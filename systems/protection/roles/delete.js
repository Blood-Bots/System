const { auditLogTypes, handleProtection } = require("../guard");
const { roleData } = require("./roleData");

const protectionType = "protection-roles-delete";

module.exports = (client) => {
    client.on("roleDelete", async role => {
        await handleProtection({
            guild: role.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: role.id,
            reason: "Anti protection: unauthorized role delete",
            restore: async () => {
                const createdRole = await role.guild.roles.create({
                    ...roleData(role),
                    reason: "Anti protection restore"
                }).catch(() => null);
                if (createdRole) await createdRole.setPosition(role.position).catch(() => null);
            }
        });
    });
};
