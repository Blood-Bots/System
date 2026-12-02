const { auditLogTypes, handleProtection } = require("../guard");
const cache = require("../utils/cache");
const { GRANULAR_STANDALONE_MAP } = require("../constants");

const roleProtectionTypes = GRANULAR_STANDALONE_MAP["protection-roles"];

module.exports = (client) => {
    client.on("guildMemberUpdate", async (oldMember, newMember) => {
        const oldRoleIds = [...oldMember.roles.cache.keys()];
        const newRoleIds = [...newMember.roles.cache.keys()];
        const rolesChanged =
            oldRoleIds.length !== newRoleIds.length ||
            oldRoleIds.some(roleId => !newMember.roles.cache.has(roleId));

        if (!rolesChanged) return;

        const isEnabled = await cache.isProtectionEnabled(newMember.guild.id, "protection-roles-memberUpdate") || await cache.isProtectionEnabled(newMember.guild.id, "protection-roles");
        if (!isEnabled) return;

        const activeType = "protection-roles-memberUpdate";


        await handleProtection({
            guild: newMember.guild,
            protectionType: activeType,
            auditType: auditLogTypes["protection-roles-memberUpdate"],
            targetId: newMember.id,
            reason: "Anti protection: unauthorized member role update",
            restore: async () => {
                await newMember.roles.set(oldRoleIds, "Anti protection restore").catch(() => null);
            }
        });
    });
};
