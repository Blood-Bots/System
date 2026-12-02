const { auditLogTypes, handleProtection } = require("../../guard");
const { getStickerSnapshot, rememberSticker } = require("../stickerSnapshot");

const protectionType = "protection-stickers";

module.exports = (client) => {
    client.on("stickerUpdate", async (oldSticker, newSticker) => {
        if (!newSticker.guild) return;

        const snapshot = getStickerSnapshot(oldSticker.guild.id, oldSticker.id);

        await handleProtection({
            guild: newSticker.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: newSticker.id,
            reason: "Anti protection: unauthorized sticker update",
            restore: async () => {
                await newSticker.edit({
                    name: snapshot?.name ?? oldSticker.name,
                    description: snapshot?.description ?? oldSticker.description,
                    tags: snapshot?.tags ?? oldSticker.tags,
                    reason: "Anti protection restore"
                }).catch(() => null);
            }
        });

        await rememberSticker(newSticker);
    });
};
