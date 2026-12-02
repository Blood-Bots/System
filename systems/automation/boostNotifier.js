const { MessageType } = require('discord.js');
const configProvider = require('../core/configProvider');
const logger = require('../../utils/core/logger');
const { t, getBotLang } = require('../../utils/core/i18n');

const DEFAULT_BOOST_MESSAGE = t("general.boost_default_msg", "ar");
const recentBoosts = new Map();

function isBoostEnabled() {
    const raw = configProvider.get("BOOST_SYSTEM_ENABLED");
    if (raw === undefined || raw === null) return true;
    return raw === true || raw === "true" || raw === "1" || raw === "on";
}

function formatBoostMessage(template, member) {
    const lang = getBotLang(configProvider);
    if (!template) template = t("general.boost_default_msg", lang);
    const guild = member ? member.guild : null;
    const guildName = guild ? guild.name : `${configProvider.get("SERVER_NAME_EN") || "Blood"} Server`;
    const boostCount = guild ? (guild.premiumSubscriptionCount || 0) : 1;
    const boostLevel = guild ? (guild.premiumTier || 0) : 1;
    const mention = member ? `<@${member.id}>` : "<@USER_ID>";
    const username = member ? (member.displayName || member.user?.username || t("general.boost_member_fallback", lang)) : t("general.boost_name_fallback", lang);

    return template
        .replace(/\{mention\}|\{user\}/gi, mention)
        .replace(/\{username\}|\{name\}/gi, username)
        .replace(/\{server\}|\{guild\}/gi, guildName)
        .replace(/\{count\}|\{boostCount\}/gi, boostCount)
        .replace(/\{level\}|\{boostLevel\}/gi, boostLevel);
}

const BoostConfig = require('../../models/features/BoostConfig');

async function triggerBoostNotification(member, fallbackChannel = null) {
    if (!member || !member.guild) return;

    const guild = member.guild;
    const boostConfig = await BoostConfig.findOne({ guildId: guild.id }).lean();
    if (!boostConfig || !boostConfig.enabled) return;

    const configuredChannelId = boostConfig.channelId;
    if (!configuredChannelId) {
        return;
    }

    const now = Date.now();
    const dedupKey = `${guild.id}:${member.id}`;
    const lastTrigger = recentBoosts.get(dedupKey);
    if (lastTrigger && (now - lastTrigger < 15000)) {
        return;
    }
    recentBoosts.set(dedupKey, now);

    const targetChannel = guild.channels.cache.get(configuredChannelId) || await guild.channels.fetch(configuredChannelId).catch(() => null);
    if (!targetChannel) {
        logger.warn("BOOST", `Configured boost channel ID ${configuredChannelId} not found in guild.`);
        return;
    }

    const lang = getBotLang(configProvider);
    const template = boostConfig.messageText || t("general.boost_default_msg", lang);
    const formattedMessage = formatBoostMessage(template, member);

    await targetChannel.send({
        content: formattedMessage,
        allowedMentions: { users: [member.id] }
    }).catch(err => logger.error("BOOST", "Failed to send boost message", err));

    logger.success("BOOST", `Sent boost thank-you message for ${member.user?.tag || member.id} in #${targetChannel.name}`);
}

function initBoostNotifier(client) {
    const BOOST_MESSAGE_TYPES = [
        MessageType.GuildBoost,
        MessageType.GuildBoostTier1,
        MessageType.GuildBoostTier2,
        MessageType.GuildBoostTier3,
        8, 9, 10, 11
    ];

    client.on('messageCreate', async (message) => {
        try {
            if (!message.guild) return;
            if (BOOST_MESSAGE_TYPES.includes(message.type)) {
                const member = message.member || await message.guild.members.fetch(message.author.id).catch(() => null);
                if (member) {
                    await triggerBoostNotification(member, message.channel);
                }
            }
        } catch (err) {
            logger.error("BOOST", "Error in messageCreate boost handler", err);
        }
    });

    client.on('guildMemberUpdate', async (oldMember, newMember) => {
        try {
            const wasBoosting = !!oldMember.premiumSince;
            const isBoostingNow = !!newMember.premiumSince;

            if (!wasBoosting && isBoostingNow) {
                await triggerBoostNotification(newMember);
            }
        } catch (err) {
            logger.error("BOOST", "Error in guildMemberUpdate boost handler", err);
        }
    });

    logger.success("BOOST", "Server Boost Notifier system (Multi-Event) initialized successfully");
}

module.exports = { initBoostNotifier, formatBoostMessage, triggerBoostNotification, DEFAULT_BOOST_MESSAGE };
