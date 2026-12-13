const { AuditLogEvent } = require("discord.js");

const cache = require("./utils/cache");
const logger = require("./utils/logger");
const punishment = require("./utils/punishment");

const auditLogTypes = {
    "protection-banning": AuditLogEvent.MemberBanAdd,
    "protection-kicking": AuditLogEvent.MemberKick,
    "protection-channles-create": AuditLogEvent.ChannelCreate,
    "protection-channles-delete": AuditLogEvent.ChannelDelete,
    "protection-channles-rename": AuditLogEvent.ChannelUpdate,
    "protection-channles-update": AuditLogEvent.ChannelUpdate,
    "protection-categories-create": AuditLogEvent.ChannelCreate,
    "protection-categories-delete": AuditLogEvent.ChannelDelete,
    "protection-categories-rename": AuditLogEvent.ChannelUpdate,
    "protection-categories-update": AuditLogEvent.ChannelUpdate,
    "protection-roles-create": AuditLogEvent.RoleCreate,
    "protection-roles-delete": AuditLogEvent.RoleDelete,
    "protection-roles-rename": AuditLogEvent.RoleUpdate,
    "protection-roles-update": AuditLogEvent.RoleUpdate,
    "protection-roles-memberUpdate": AuditLogEvent.MemberRoleUpdate,
    "protection-pruningMembers": AuditLogEvent.MemberPrune,
    "protection-vanityUrl": AuditLogEvent.GuildUpdate,
    "protection-webhooks-create": AuditLogEvent.WebhookCreate,
    "protection-webhooks-delete": AuditLogEvent.WebhookDelete,
    "protection-guild-name": AuditLogEvent.GuildUpdate,
    "protection-guild-icon": AuditLogEvent.GuildUpdate,
    "protection-guild-banner": AuditLogEvent.GuildUpdate,
    "protection-guild-inviteBanner": AuditLogEvent.GuildUpdate,
    "protection-guild-settings": AuditLogEvent.GuildUpdate,
    "protection-emojis-delete": AuditLogEvent.EmojiDelete,
    "protection-emojis-rename": AuditLogEvent.EmojiUpdate,
    "protection-stickers-create": AuditLogEvent.StickerCreate,
    "protection-stickers-delete": AuditLogEvent.StickerDelete,
    "protection-addingBots": AuditLogEvent.BotAdd,
    "protection-invite-delete": AuditLogEvent.InviteDelete,
    "protection-event-create": AuditLogEvent.GuildScheduledEventCreate,
    "protection-event-delete": AuditLogEvent.GuildScheduledEventDelete,
    "protection-event-update": AuditLogEvent.GuildScheduledEventUpdate
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchAuditEntry(guild, auditType, targetId) {
    const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
    if (!me?.permissions.has("ViewAuditLog")) return null;

    for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) await sleep(300);

        const logs = await guild.fetchAuditLogs({
            type: auditType,
            limit: 15
        }).catch(() => null);

        if (!logs) continue;

        const now = Date.now();
        const found = logs.entries.find(entry => {
            const isFresh = now - entry.createdTimestamp < 20000;
            const targetMatches = !targetId || entry.target?.id === targetId;
            return isFresh && targetMatches;
        });

        if (found) return found;
    }

    return null;
}

async function handleProtection({ guild, protectionType, auditType, targetId, reason, restore, channelId = null }) {
    if (!guild || !await cache.isProtectionEnabled(guild.id, protectionType)) return;

    const auditEntry = await fetchAuditEntry(guild, auditType, targetId);
    const executorId = auditEntry?.executor?.id;

    if (!executorId) return;
    if (executorId === guild.client.user.id) return;
    if (await cache.isWhitelisted(guild, executorId, protectionType)) return;

    if (restore) {
        await restore(auditEntry).catch(() => null);
    }

    const executorTag = auditEntry?.executor?.username || 'Unknown';
    
    let resolvedChannelId = channelId;
    if (!resolvedChannelId && (protectionType.startsWith("protection-channles") || protectionType.startsWith("protection-categories"))) {
        resolvedChannelId = targetId;
    }

    const punishStatus = await punishment.punishIfNeeded(guild, executorId, protectionType, reason);
    if (punishStatus !== 'none') {
        const { action } = await punishment.getViolationLimitAndAction(guild.id, protectionType);
        
        let logType = 'BAN';
        let actionWord = 'Banned';
        let actionPresent = 'Quarantine (Ban)';

        if (action === 'kick') {
            logType = 'KICK';
            actionWord = 'Kicked';
            actionPresent = 'Kick';
        } else if (action === 'removeRoles') {
            logType = 'REMOVE_ROLES';
            actionWord = 'Stripped of Roles';
            actionPresent = 'Strip Roles';
        }

        if (punishStatus === 'success') {
            const successMsg = `Quarantined (${actionWord}) user for exceeding protection limit.`;
            await logger.recordFirewallLog(guild.id, logType, successMsg, executorId, executorTag, guild, 'success', resolvedChannelId);
        } else if (punishStatus === 'failed') {
            const failedMsg = `Attempted to ${actionPresent} user for exceeding protection limit.`;
            await logger.recordFirewallLog(guild.id, logType, failedMsg, executorId, executorTag, guild, 'failed', resolvedChannelId);
        }
    } else {
        const { limit } = await punishment.getViolationLimitAndAction(guild.id, protectionType);
        const violationCount = await punishment.countViolations(guild.id, executorId);
        const detailMsg = `Prevented unauthorized action: ${protectionType} event`;
        await logger.recordFirewallLog(guild.id, 'VIOLATION', detailMsg, executorId, executorTag, guild, null, resolvedChannelId, { violationCount, limit });
    }
}

module.exports = {
    auditLogTypes,
    handleProtection,
    
    isProtectionEnabled: cache.isProtectionEnabled,
    isWhitelisted: cache.isWhitelisted,
    setProtectionStateCache: cache.setProtectionStateCache,
    clearWhitelistCache: cache.clearWhitelistCache,
    clearProtectionCache: cache.clearProtectionCache,

    recordFirewallLog: logger.recordFirewallLog,
    clearLogChannelCache: logger.clearLogChannelCache,

    punishIfNeeded: punishment.punishIfNeeded,
    clearPunishConfigCache: punishment.clearPunishConfigCache,
    getViolationLimitAndAction: punishment.getViolationLimitAndAction,
    countViolations: punishment.countViolations,

    fetchAuditEntry
};
