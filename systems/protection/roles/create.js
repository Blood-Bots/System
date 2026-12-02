const { auditLogTypes, handleProtection } = require("../guard");

const protectionType = "protection-roles-create";

module.exports = (client) => {
    client.on("roleCreate", async role => {
        await handleProtection({
            guild: role.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: role.id,
            reason: "Anti protection: unauthorized role create",
            restore: async () => {
                await role.delete("Anti protection restore").catch(() => null);
            }
        });
    });
};
