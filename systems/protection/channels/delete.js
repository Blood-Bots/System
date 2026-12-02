const { auditLogTypes, handleProtection } = require("../guard");

const protectionType = "protection-channles-delete";

module.exports = (client) => {
    client.on("channelDelete", async channel => {
        if (channel.type === 4) return; // Ignore Category
        await handleProtection({
            guild: channel.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: channel.id,
            reason: "Anti protection: unauthorized channel delete",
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
