const { auditLogTypes, handleProtection } = require("../../guard");
const { getStickerSnapshot, forgetSticker } = require("../stickerSnapshot");

const protectionType = "protection-stickers-delete";

module.exports = (client) => {
    client.on("stickerDelete", async (sticker) => {
        if (!sticker.guild) return;

        const snapshot = getStickerSnapshot(sticker.guild.id, sticker.id);

        await handleProtection({
            guild: sticker.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: sticker.id,
            reason: "Anti protection: unauthorized sticker delete",
            restore: async () => {
                if (!snapshot?.buffer) return;

                await sticker.guild.stickers.create({
                    file: snapshot.buffer,
                    name: snapshot.name,
                    description: snapshot.description || snapshot.name,
                    tags: snapshot.tags || snapshot.name
                }).catch(() => null);
            }
        });

        forgetSticker(sticker.guild.id, sticker.id);
    });
};
