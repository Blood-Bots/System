const { PermissionsBitField } = require("discord.js");
const GuildPunishConfig = require("../../../models/protection/GuildPunishConfig");
const Violation = require("../../../models/protection/Violation");
const { isWhitelisted } = require("./cache");
const { isInstantPunishType } = require("../constants");

const punishConfigCache = new Map();

function clearPunishConfigCache() {
    punishConfigCache.clear();
}

async function getViolationLimitAndAction(guildId, protectionType) {
    const key = `${guildId}:${protectionType}`;
    if (punishConfigCache.has(key)) {
        return punishConfigCache.get(key);
    }

    try {
        const config = await GuildPunishConfig.findOne({
            guild_id: guildId,
            protection_type: protectionType
        });

        const limit = config ? config.violation_limit : (isInstantPunishType(protectionType) ? 0 : 5);
        const action = config?.action || 'ban';
        const result = { limit, action };
        punishConfigCache.set(key, result);
        return result;
    } catch (error) {
        console.error('Failed to get violation limit and action:', error.message);
        const limit = isInstantPunishType(protectionType) ? 0 : 5;
        return { limit, action: 'ban' };
    }
}

async function countViolations(guildId, userId) {
    try {
        const count = await Violation.countDocuments({
            guild_id: guildId,
            user_id: userId
        });
        return count;
    } catch (error) {
        console.error('Failed to count violations:', error.message);
        return 0;
    }
}

async function recordViolation(guildId, userId, protectionType) {
    try {
        await Violation.create({
            guild_id: guildId,
            user_id: userId,
            protection_type: protectionType,
            created_at: Date.now()
        });
    } catch (error) {
        console.error('Failed to record violation:', error.message);
    }
}

async function clearViolations(guildId, userId) {
    try {
        await Violation.deleteMany({
            guild_id: guildId,
            user_id: userId
        });
    } catch (error) {
        console.error('Failed to clear violations:', error.message);
    }
}

async function canActOnExecutor(guild, executorId, actionType = 'ban') {
    if (!executorId || executorId === guild.client.user.id || executorId === guild.ownerId) return false;

    const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
    if (!botMember) return false;

    const executorMember = await guild.members.fetch(executorId).catch(() => null);

    if (actionType === 'ban') {
        if (!botMember.permissions.has(PermissionsBitField.Flags.BanMembers)) return false;
        if (executorMember && !executorMember.bannable) return false;
    } else if (actionType === 'kick') {
        if (!executorMember || !botMember.permissions.has(PermissionsBitField.Flags.KickMembers)) return false;
        if (!executorMember.kickable) return false;
    } else if (actionType === 'removeRoles') {
        if (!executorMember || !botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) return false;
        if (botMember.roles.highest.position <= executorMember.roles.highest.position) return false;
    }

    return true;
}

async function punishIfNeeded(guild, executorId, protectionType, reason) {
    if (!executorId) return 'none';
    if (await isWhitelisted(guild, executorId, protectionType)) return 'none';

    if (isInstantPunishType(protectionType)) {
        const canAct = await canActOnExecutor(guild, executorId, 'ban');
        if (!canAct) return 'failed';
        const success = await guild.members.ban(executorId, { reason, deleteMessageSeconds: 0 })
            .then(() => true)
            .catch(() => false);
        return success ? 'success' : 'failed';
    }

    const { limit, action } = await getViolationLimitAndAction(guild.id, protectionType);

    await recordViolation(guild.id, executorId, protectionType);
    const violationCount = await countViolations(guild.id, executorId);

    if (violationCount >= limit) {
        const canAct = await canActOnExecutor(guild, executorId, action);
        if (!canAct) return 'failed';

        let success = false;
        if (action === 'ban') {
            success = await guild.members.ban(executorId, { reason, deleteMessageSeconds: 0 })
                .then(() => true)
                .catch(() => false);
        } else if (action === 'kick') {
            const member = await guild.members.fetch(executorId).catch(() => null);
            if (member) {
                success = await member.kick(reason)
                    .then(() => true)
                    .catch(() => false);
            }
        } else if (action === 'removeRoles') {
            const member = await guild.members.fetch(executorId).catch(() => null);
            if (member) {
                success = await member.roles.set([], reason)
                    .then(() => true)
                    .catch(() => false);
            }
        }

        if (success) {
            await clearViolations(guild.id, executorId);
            return 'success';
        } else {
            return 'failed';
        }
    }

    return 'none';
}

module.exports = {
    clearPunishConfigCache,
    punishIfNeeded,
    getViolationLimitAndAction,
    countViolations
};
