const { rememberGuild, rememberAllGuilds } = require("./guildSnapshot");
const { rememberAllEmojis } = require("./emojiSnapshot");
const { rememberAllStickers } = require("./stickerSnapshot");
const registerGuildUpdate = require("./update");
const registerEmojiProtection = require("./emojis");
const registerStickerProtection = require("./stickers");

module.exports = (client) => {
    client.once("clientReady", async () => {
        await rememberAllGuilds(client);
        await rememberAllEmojis(client);
        await rememberAllStickers(client);
    });

    client.on("guildCreate", async (guild) => {
        await rememberGuild(guild);
    });

    registerGuildUpdate(client);
    registerEmojiProtection(client);
    registerStickerProtection(client);
};
