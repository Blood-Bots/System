const { ContainerBuilder, MessageFlags, SectionBuilder, ThumbnailBuilder, TextDisplayBuilder } = require("discord.js");
const FirewallLog = require("../../../models/protection/FirewallLog");
const LogsConfig = require("../../../models/guild/LogsConfig");
const emojis = require('../../../data/emojis');

const logChannelCache = new Map();

async function getLogChannel(guildId) {
    const cacheKey = `logch:${guildId}`;
    if (logChannelCache.has(cacheKey)) {
        const cached = logChannelCache.get(cacheKey);
        if (Date.now() - cached.ts < 60000) return cached.value;
    }
    try {
        const config = await LogsConfig.findOne({ guildId });
        let val = null;
        if (config && config.events) {
            const firewallEvent = config.events.get("firewall") || config.events.get("protection") || config.events.get("moderation");
            if (firewallEvent && firewallEvent.enabled && firewallEvent.channelId) {
                val = firewallEvent.channelId;
            }
        }
        logChannelCache.set(cacheKey, { value: val, ts: Date.now() });
        return val;
    } catch {
        return null;
    }
}

function buildBar(current, max) {
    if (!max || max <= 0) return '';
    const filled = Math.min(Math.round((current / max) * 8), 8);
    return '🟥'.repeat(filled) + '⬛'.repeat(8 - filled);
}

async function sendLogEmbed(guild, eventType, details, userId, userTag, status = null, channelId = null, extra = null) {
    try {
        const logChannelId = await getLogChannel(guild.id);
        if (!logChannelId) return;

        const channel = guild.channels.cache.get(logChannelId) || await guild.channels.fetch(logChannelId).catch(() => null);
        if (!channel || !channel.isTextBased()) return;

        const unixTimestamp = Math.floor(Date.now() / 1000);

        const escapedUserTag = userTag ? userTag.replace(/@/g, '@\u200b') : 'System';
        const escapedDetails = details
            ? details.replace(/@everyone/g, '@\u200beveryone').replace(/@here/g, '@\u200bhere')
            : '';

        const isViolation = eventType === 'VIOLATION';
        const headerEmoji = isViolation ? `${emojis.warning}` : '🛡️';
        const headerTitle = isViolation ? 'Security Warning' : 'Security Action';
        const actionLabel = isViolation ? 'Prevention Trigger' : 'Anti-Raid Mitigation';

        const executorDisplay = userId ? `<@${userId}>` : `@\u200b${escapedUserTag}`;

        const headerSection = new SectionBuilder();

        if (userId) {
            const user = await guild.client.users.fetch(userId).catch(() => null);
            if (user) {
                headerSection.setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setURL(user.displayAvatarURL({ extension: 'png', size: 256 }))
                        .setDescription(escapedUserTag)
                );
            }
        }

        headerSection.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `# ${headerEmoji} **${headerTitle}**\n` +
                `**Action:** ${actionLabel}\n` +
                `**User:** ${executorDisplay} ( \`${userId || 'System'}\` )`
            )
        );

        let statusText = 'Ban';
        if (eventType === 'KICK')          statusText = 'Kick';
        else if (eventType === 'REMOVE_ROLES') statusText = 'Remove Roles';
        else if (isViolation)              statusText = 'None (Alert Only)';

        if (status === 'failed') {
            statusText = `Cannot ${statusText} (Missing Permissions ${emojis.error})`;
        } else if (status === 'success') {
            statusText += ` (Executed ${emojis.success})`;
        }

        let detailsContent =
            `# ${emojis.pin} **Action Details**\n\n` +
            `**Punishment:** ${statusText}\n` +
            `**Reason:** ${escapedDetails}`;

        if (isViolation && extra && typeof extra.violationCount === 'number' && typeof extra.limit === 'number') {
            const remaining = Math.max(0, extra.limit - extra.violationCount);
            const bar = buildBar(extra.violationCount, extra.limit);
            detailsContent +=
                `\n\n**Violations:** \`${extra.violationCount}\` of \`${extra.limit}\`  ${bar}\n` +
                (remaining > 0
                    ? `**Remaining before punishment:** \`${remaining}\``
                    : `${emojis.error} **Limit reached** — punishment is being applied.`
                );
        }

        const targetContent =
            `# 🎯 **Target Information**\n\n` +
            `**Server:** **${guild.name}** ( \`${guild.id}\` )\n` +
            `**Channel:** ${channelId ? `<#${channelId}>` : '`Global (Server-wide)`'}\n` +
            `-# ${emojis.ticketClose} Security Protection • <t:${unixTimestamp}:F>`;

        const container = new ContainerBuilder();
        container
            .addSectionComponents(headerSection)
            .addSeparatorComponents((s) => s)
            .addTextDisplayComponents((text) => text.setContent(detailsContent))
            .addSeparatorComponents((s) => s)
            .addTextDisplayComponents((text) => text.setContent(targetContent));

        await channel.send({
            components: [container],
            allowedMentions: { parse: [], users: [] },
            flags: MessageFlags.IsComponentsV2
        }).catch(() => null);
    } catch {
    }
}

async function recordFirewallLog(guildId, eventType, details, userId, userTag, guild, status = null, channelId = null, extra = null) {
    try {
        const mongoose = require('mongoose');
        if (mongoose.connection && mongoose.connection.readyState === 1) {
            await FirewallLog.create({
                guild_id: guildId,
                event_type: eventType,
                details: details,
                user_id: userId,
                user_tag: userTag || 'System',
                created_at: Date.now()
            });
        }

        if (guild) {
            await sendLogEmbed(guild, eventType, details, userId, userTag, status, channelId, extra);
        }
    } catch (err) {
        console.error("Failed to write firewall log:\n", err?.stack || err);
    }
}

function clearLogChannelCache() {
    logChannelCache.clear();
}

module.exports = {
    recordFirewallLog,
    clearLogChannelCache,
};
