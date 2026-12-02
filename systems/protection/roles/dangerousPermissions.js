const { AuditLogEvent, PermissionFlagsBits } = require("discord.js");
const { isProtectionEnabled, isWhitelisted, fetchAuditEntry, punishIfNeeded, recordFirewallLog, getViolationLimitAndAction, countViolations } = require("../guard");

const DANGEROUS_PERMISSIONS = [
    PermissionFlagsBits.Administrator,
    PermissionFlagsBits.ManageGuild,
    PermissionFlagsBits.ManageRoles,
    PermissionFlagsBits.BanMembers,
    PermissionFlagsBits.KickMembers
];

module.exports = (client) => {
    client.on("guildMemberUpdate", async (oldMember, newMember) => {
        if (!newMember || !newMember.guild) return;
        const guild = newMember.guild;

        const protectionType = "protection-dangerous-permissions";
        if (!await isProtectionEnabled(guild.id, protectionType)) return;

        const addedRoles = newMember.roles.cache.filter(role => !oldMember.roles.cache.has(role.id));
        if (addedRoles.size === 0) return;

        const dangerousAddedRoles = addedRoles.filter(role => 
            DANGEROUS_PERMISSIONS.some(perm => role.permissions.has(perm))
        );

        if (dangerousAddedRoles.size === 0) return;

        const auditEntry = await fetchAuditEntry(guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
        const executorId = auditEntry?.executor?.id;

        if (!executorId || executorId === guild.client.user.id) return;

        if (await isWhitelisted(guild, executorId, protectionType)) return;

        for (const role of dangerousAddedRoles.values()) {
            await newMember.roles.remove(role, "Protection: Unauthorized dangerous permission grant").catch(() => null);
        }

        const executorTag = auditEntry?.executor?.username || 'Unknown';
        const roleNames = dangerousAddedRoles.map(r => r.name).join(", ");

        const punishStatus = await punishIfNeeded(
            guild,
            executorId,
            protectionType,
            `Granted dangerous permissions (${roleNames}) to ${newMember.user.tag}`
        );

        if (punishStatus !== 'none') {
            const { action } = await getViolationLimitAndAction(guild.id, protectionType);
            let logType = action === 'kick' ? 'KICK' : (action === 'removeRoles' ? 'REMOVE_ROLES' : 'BAN');
            await recordFirewallLog(
                guild.id,
                logType,
                `Quarantined admin for granting dangerous roles (${roleNames}) to ${newMember.user.tag}.`,
                executorId,
                executorTag,
                guild,
                punishStatus === 'success' ? 'success' : 'failed'
            );
        } else {
            const { limit } = await getViolationLimitAndAction(guild.id, protectionType);
            const violationCount = await countViolations(guild.id, executorId);
            await recordFirewallLog(
                guild.id,
                'VIOLATION',
                `Prevented unauthorized dangerous role grant (${roleNames}) to ${newMember.user.tag}`,
                executorId,
                executorTag,
                guild,
                null,
                null,
                { violationCount, limit }
            );
        }
    });
};
