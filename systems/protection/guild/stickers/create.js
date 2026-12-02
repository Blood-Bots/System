const { auditLogTypes, handleProtection } = require("../../guard");
const { rememberSticker } = require("../stickerSnapshot");

const protectionType = "protection-stickers-create";

module.exports = (client) => {
    client.on("stickerCreate", async (sticker) => {
        if (!sticker.guild) return;

        await handleProtection({
            guild: sticker.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: sticker.id,
            reason: "Anti protection: unauthorized sticker create",
            restore: async () => {
                await sticker.delete("Anti protection restore").catch(() => null);
            }
        });

        await rememberSticker(sticker);
    });
};
