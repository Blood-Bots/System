const { auditLogTypes, handleProtection } = require("../guard");
const cache = require("../utils/cache");

module.exports = (client) => {
    client.on("channelUpdate", async (oldChannel, newChannel) => {
        if (oldChannel.type !== 4 || newChannel.type !== 4) return; // Only process Categories
        
        const isRename = oldChannel.name !== newChannel.name;
        const isUpdate = !oldChannel.permissionOverwrites.cache.equals(newChannel.permissionOverwrites.cache) || 
                         oldChannel.position !== newChannel.position;

        if (!isRename && !isUpdate) return;

        let triggeredType = null;
        if (isUpdate && await cache.isProtectionEnabled(newChannel.guild.id, "protection-categories-update")) {
            triggeredType = "protection-categories-update";
        } else if (isRename && await cache.isProtectionEnabled(newChannel.guild.id, "protection-categories-rename")) {
            triggeredType = "protection-categories-rename";
        }

        if (triggeredType) {
            await handleProtection({
                guild: newChannel.guild,
                protectionType: triggeredType,
                auditType: auditLogTypes[triggeredType],
                targetId: newChannel.id,
                reason: `Anti protection: unauthorized category ${triggeredType.includes("rename") ? "rename" : "update"}`,
                restore: async () => {
                    await newChannel.edit({
                        name: oldChannel.name,
                        permissionOverwrites: oldChannel.permissionOverwrites.cache,
                        position: oldChannel.rawPosition,
                        reason: "Anti protection restore"
                    }).catch(() => null);
                }
            });
        }
    });
};
