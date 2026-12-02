const AntiRaidConfig = require('../../../models/protection/AntiRaidConfig');
const { recordFirewallLog } = require('../guard');
const antiRaidQueue = require('./antiRaidQueue');
const emojis = require('../../../data/emojis');

const guildRaidStates = new Map();
const antiRaidConfigCache = new Map();

function getRaidState(guildId) {
    if (!guildRaidStates.has(guildId)) {
        guildRaidStates.set(guildId, {
            isRaidActive: false,
            recentJoins: [],
            raidedUsers: [],
            cooldownTimer: null
        });
    }
    return guildRaidStates.get(guildId);
}

function getMaxAccountAgeDays(maxAccountAgeStr) {
    switch (maxAccountAgeStr) {
        case '1week': return 7;
        case '1month': return 30;
        case '3months': return 90;
        case 'none': return 0;
        default: return 90;
    }
}

async function getAntiRaidConfig(guildId) {
    if (antiRaidConfigCache.has(guildId)) {
        return antiRaidConfigCache.get(guildId);
    }

    try {
        let config = await AntiRaidConfig.findOne({ guild_id: guildId });
        if (!config) {
            config = new AntiRaidConfig({ guild_id: guildId });
        }
        antiRaidConfigCache.set(guildId, config);
        return config;
    } catch (e) {
        console.error('[ANTI-RAID] Error fetching config:', e);
        return null;
    }
}

function clearAntiRaidConfigCache(guildId) {
    if (guildId) {
        antiRaidConfigCache.delete(guildId);
    } else {
        antiRaidConfigCache.clear();
    }
}

function isRaidActiveForGuild(guildId) {
    const state = guildRaidStates.get(guildId);
    return state ? state.isRaidActive : false;
}

function isWelcomeDisabledForGuild(guildId) {
    const state = guildRaidStates.get(guildId);
    if (!state || !state.isRaidActive) return false;
    const config = antiRaidConfigCache.get(guildId);
    return config ? Boolean(config.disable_welcome) : true;
}

async function sendRaidMessage(guild, channelId, rawMessage, state) {
    if (!rawMessage) return;
    try {
        const channel = channelId ? guild.channels.cache.get(channelId) : (guild.systemChannel || null);
        if (!channel) return;

        const usersCount = state.raidedUsers.length;
        const usersNames = state.raidedUsers.map(u => u.username || u.tag || u.id).join(', ') || 'None';
        const usersMentions = state.raidedUsers.map(u => `<@${u.id}>`).join(' ') || 'None';

        const formattedText = rawMessage
            .replace(/\[usersCount\]/g, usersCount)
            .replace(/\[usersNames\]/g, usersNames)
            .replace(/\[users\]/g, usersMentions);

        await channel.send({ content: formattedText }).catch(() => {});
    } catch (e) {
        console.error('[ANTI-RAID] Error sending alert message:', e);
    }
}

async function handleAntiRaidMemberJoin(member) {
    if (!member || !member.guild) return;
    const guild = member.guild;
    const config = await getAntiRaidConfig(guild.id);

    if (!config || !config.enabled) return;

    const state = getRaidState(guild.id);
    const now = Date.now();
    const accountAgeDays = (now - member.user.createdTimestamp) / (1000 * 60 * 60 * 24);
    const maxDays = getMaxAccountAgeDays(config.max_account_age);

    if (state.isRaidActive) {
        resetRaidCooldown(guild, config, state);

        if (maxDays > 0 && accountAgeDays < maxDays) {
            state.raidedUsers.push({ id: member.id, username: member.user.username, tag: member.user.tag });
            antiRaidQueue.enqueue({
                guild,
                guildId: guild.id,
                member,
                action: config.action,
                reason: 'Anti-Raid: Active Wave Account',
                logDetails: `Anti-Raid Active Mode: Account age (${Math.round(accountAgeDays)}d < ${maxDays}d)`
            });
        }
        return;
    }

    state.recentJoins.push({
        id: member.id,
        user: member.user,
        joinedAt: now,
        ageDays: accountAgeDays
    });

    const windowStart = now - (config.window_seconds * 1000);
    state.recentJoins = state.recentJoins.filter(entry => entry.joinedAt >= windowStart);

    if (state.recentJoins.length >= config.join_threshold) {
        await activateRaidMode(guild, config, state, maxDays);
    }
}

async function activateRaidMode(guild, config, state, maxDays) {
    state.isRaidActive = true;
    console.warn(`[ANTI-RAID] 🚨 Raid Mode Activated for Guild: ${guild.name} (${guild.id})`);

    await recordFirewallLog(
        guild.id,
        'ANTI_RAID',
        `🚨 Anti-Raid Mode Activated: Triggered by ${state.recentJoins.length} rapid join(s) within ${config.window_seconds}s`,
        'System',
        'Anti-Raid Engine',
        guild
    ).catch(() => {});

    await sendRaidMessage(guild, config.alert_channel_id, config.start_message, state);

    for (const entry of state.recentJoins) {
        if (maxDays > 0 && entry.ageDays < maxDays) {
            try {
                state.raidedUsers.push({ id: entry.id, username: entry.user.username, tag: entry.user.tag });
                const target = await guild.members.fetch(entry.id).catch(() => null);
                if (target) {
                    antiRaidQueue.enqueue({
                        guild,
                        guildId: guild.id,
                        member: target,
                        action: config.action,
                        reason: 'Anti-Raid: Raid Trigger Account',
                        logDetails: `Anti-Raid Trigger Account Penalized: Account age (${Math.round(entry.ageDays)}d < ${maxDays}d)`
                    });
                }
            } catch (e) {}
        }
    }

    resetRaidCooldown(guild, config, state);
}

function resetRaidCooldown(guild, config, state) {
    if (state.cooldownTimer) clearTimeout(state.cooldownTimer);

    const cooldownMs = (config.cooldown_seconds || 60) * 1000;

    state.cooldownTimer = setTimeout(async () => {
        state.isRaidActive = false;
        console.log(`[ANTI-RAID] ✅ Raid Mode Ended for Guild: ${guild.name} (${guild.id})`);

        await recordFirewallLog(
            guild.id,
            'ANTI_RAID',
            `${emojis.success} Anti-Raid Mode Ended: ${state.raidedUsers.length} suspicious account(s) penalized during wave`,
            'System',
            'Anti-Raid Engine',
            guild
        ).catch(() => {});

        await sendRaidMessage(guild, config.alert_channel_id, config.end_message, state);

        state.recentJoins = [];
        state.raidedUsers = [];
    }, cooldownMs);
}

function setMockAntiRaidConfig(guildId, config) {
    antiRaidConfigCache.set(guildId, config);
}

module.exports = {
    handleAntiRaidMemberJoin,
    getAntiRaidConfig,
    clearAntiRaidConfigCache,
    setMockAntiRaidConfig,
    isRaidActiveForGuild,
    isWelcomeDisabledForGuild
};
