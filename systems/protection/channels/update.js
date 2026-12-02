const { auditLogTypes, handleProtection } = require("../guard");
const cache = require("../utils/cache");
const { editableChannelData } = require("./channelData");

module.exports = (client) => {
    client.on("channelUpdate", async (oldChannel, newChannel) => {
        if (oldChannel.type === 4 || newChannel.type === 4) return; // Ignore Category
        
        const isRename = oldChannel.name !== newChannel.name;
        const isUpdate = !oldChannel.permissionOverwrites.cache.equals(newChannel.permissionOverwrites.cache) || 
                         oldChannel.topic !== newChannel.topic ||
                         oldChannel.nsfw !== newChannel.nsfw ||
                         oldChannel.bitrate !== newChannel.bitrate ||
                         oldChannel.userLimit !== newChannel.userLimit ||
                         oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser ||
                         oldChannel.position !== newChannel.position;

        if (!isRename && !isUpdate) return;

        let triggeredType = null;
        if (isUpdate && await cache.isProtectionEnabled(newChannel.guild.id, "protection-channles-update")) {
            triggeredType = "protection-channles-update";
        } else if (isRename && await cache.isProtectionEnabled(newChannel.guild.id, "protection-channles-rename")) {
            triggeredType = "protection-channles-rename";
        }

        if (triggeredType) {
            await handleProtection({
                guild: newChannel.guild,
                protectionType: triggeredType,
                auditType: auditLogTypes[triggeredType],
                targetId: newChannel.id,
                reason: `Anti protection: unauthorized channel ${triggeredType.includes("rename") ? "rename" : "update"}`,
                restore: async () => {
                    await newChannel.edit(editableChannelData(oldChannel), "Anti protection restore").catch(() => null);
                }
            });
        }
    });
};
