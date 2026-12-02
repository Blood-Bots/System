const { auditLogTypes, handleProtection } = require("../../guard");
const { getEmojiSnapshot, forgetEmoji } = require("../emojiSnapshot");

const protectionType = "protection-emojis-delete";

module.exports = (client) => {
    client.on("emojiDelete", async (emoji) => {
        const snapshot = getEmojiSnapshot(emoji.guild.id, emoji.id);

        await handleProtection({
            guild: emoji.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: emoji.id,
            reason: "Anti protection: unauthorized emoji delete",
            restore: async () => {
                if (!snapshot?.buffer) return;

                await emoji.guild.emojis.create({
                    attachment: snapshot.buffer,
                    name: snapshot.name
                }).catch(() => null);
            }
        });

        forgetEmoji(emoji.guild.id, emoji.id);
    });
};
