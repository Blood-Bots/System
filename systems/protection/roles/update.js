const { auditLogTypes, handleProtection } = require("../guard");
const cache = require("../utils/cache");
const { roleData } = require("./roleData");

module.exports = (client) => {
    client.on("roleUpdate", async (oldRole, newRole) => {
        const isRename = oldRole.name !== newRole.name;
        const isUpdate = oldRole.permissions.bitfield !== newRole.permissions.bitfield || 
                         oldRole.color !== newRole.color ||
                         oldRole.hoist !== newRole.hoist ||
                         oldRole.mentionable !== newRole.mentionable ||
                         oldRole.position !== newRole.position;

        if (!isRename && !isUpdate) return;

        let triggeredType = null;
        if (isUpdate && await cache.isProtectionEnabled(newRole.guild.id, "protection-roles-update")) {
            triggeredType = "protection-roles-update";
        } else if (isRename && await cache.isProtectionEnabled(newRole.guild.id, "protection-roles-rename")) {
            triggeredType = "protection-roles-rename";
        }

        if (triggeredType) {
            await handleProtection({
                guild: newRole.guild,
                protectionType: triggeredType,
                auditType: auditLogTypes[triggeredType],
                targetId: newRole.id,
                reason: `Anti protection: unauthorized role ${triggeredType.includes("rename") ? "rename" : "update"}`,
                restore: async () => {
                    await newRole.edit(roleData(oldRole), "Anti protection restore").catch(() => null);
                    await newRole.setPosition(oldRole.position).catch(() => null);
                }
            });
        }
    });
};
