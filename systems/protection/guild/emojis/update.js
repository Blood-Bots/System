const { auditLogTypes, handleProtection } = require("../../guard");
const { getEmojiSnapshot, rememberEmoji } = require("../emojiSnapshot");

const protectionType = "protection-emojis-rename";

module.exports = (client) => {
    client.on("emojiUpdate", async (oldEmoji, newEmoji) => {
        const snapshot = getEmojiSnapshot(oldEmoji.guild.id, oldEmoji.id);

        await handleProtection({
            guild: newEmoji.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: newEmoji.id,
            reason: "Anti protection: unauthorized emoji update",
            restore: async () => {
                if (snapshot?.buffer) {
                    await newEmoji.delete("Anti protection restore").catch(() => null);
                    await newEmoji.guild.emojis.create({
                        attachment: snapshot.buffer,
                        name: snapshot.name
                    }).catch(() => null);
                    return;
                }

                if (snapshot?.name) {
                    await newEmoji.edit({ name: snapshot.name, reason: "Anti protection restore" }).catch(() => null);
                }
            }
        });

        await rememberEmoji(newEmoji);
    });
};
