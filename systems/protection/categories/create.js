const { auditLogTypes, handleProtection } = require("../guard");

const protectionType = "protection-categories-create";

module.exports = (client) => {
    client.on("channelCreate", async channel => {
        if (channel.type !== 4) return; // Only process Categories (Type 4)
        await handleProtection({
            guild: channel.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: channel.id,
            reason: "Anti protection: unauthorized category create",
            restore: async () => {
                await channel.delete("Anti protection restore").catch(() => null);
            }
        });
    });
};
