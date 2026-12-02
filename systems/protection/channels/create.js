const { auditLogTypes, handleProtection } = require("../guard");

const protectionType = "protection-channles-create";

module.exports = (client) => {
    client.on("channelCreate", async channel => {
        if (channel.type === 4) return; // Ignore Category
        await handleProtection({
            guild: channel.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: channel.id,
            reason: "Anti protection: unauthorized channel create",
            restore: async () => {
                await channel.delete("Anti protection restore").catch(() => null);
            }
        });
    });
};
