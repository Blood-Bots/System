const { auditLogTypes, handleProtection } = require("../../guard");
const { rememberEmoji } = require("../emojiSnapshot");

const protectionType = "protection-emojis";

module.exports = (client) => {
    client.on("emojiCreate", async (emoji) => {
        await handleProtection({
            guild: emoji.guild,
            protectionType,
            auditType: auditLogTypes[protectionType],
            targetId: emoji.id,
            reason: "Anti protection: unauthorized emoji create",
            restore: async () => {
                await emoji.delete("Anti protection restore").catch(() => null);
            }
        });

        await rememberEmoji(emoji);
    });
};
