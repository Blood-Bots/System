const { auditLogTypes, handleProtection } = require("../guard");

const protectionType = "protection-categories-delete";

module.exports = (client) => {
    client.on("channelDelete", async channel => {
        if (channel.type !== 4) return; // Only process Categories
        await handleProtection({
            guild: channel.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: channel.id,
            reason: "Anti protection: unauthorized category delete",
            restore: async () => {
                const cloned = await channel.clone({
                    name: channel.name,
                    reason: "Anti protection restore"
                }).catch(() => null);
                if (cloned) await cloned.setPosition(channel.rawPosition).catch(() => null);
            }
        });
    });
};
