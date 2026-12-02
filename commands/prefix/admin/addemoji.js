const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { t, getBotLang } = require("../../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) return;
    if (!hasCommandAccess(message.member, "addemoji")) {
      return;
    }
    if (
      !message.guild.members.me.permissions.has(
        PermissionFlagsBits.ManageGuildExpressions
      ) &&
      !message.guild.members.me.permissions.has(
        PermissionFlagsBits.ManageEmojisAndStickers
      )
    ) {
      return message.reply(`${emojis.error} ${t("admin.addemoji_no_perm", lang)}`);
    }
    let imageUrl = null;
    let name = args[0] || null;
    if (message.attachments.size > 0) {
      imageUrl = message.attachments.first().url;
    }
    else if (message.stickers.size > 0) {
      imageUrl = message.stickers.first().url;
      if (!name) name = message.stickers.first().name;
    }
    else if (/<a?:(\w+):(\d+)>/.test(message.content)) {
      const match = message.content.match(/<a?:(\w+):(\d+)>/);
      if (match) {
        const isAnimated = message.content.includes("<a:");
        imageUrl = `https://cdn.discordapp.com/emojis/${match[2]}.${
          isAnimated ? "gif" : "png"
        }`;
        if (!name) name = match[1];
      }
    }
    else if (message.reference) {
      const refMsg = await message.fetchReference().catch(() => null);
      if (refMsg) {
        if (refMsg.attachments.size > 0) {
          imageUrl = refMsg.attachments.first().url;
        } else if (refMsg.stickers.size > 0) {
          imageUrl = refMsg.stickers.first().url;
          if (!name) name = refMsg.stickers.first().name;
        } else if (/<a?:(\w+):(\d+)>/.test(refMsg.content)) {
          const match = refMsg.content.match(/<a?:(\w+):(\d+)>/);
          if (match) {
            const isAnimated = refMsg.content.includes("<a:");
            imageUrl = `https://cdn.discordapp.com/emojis/${match[2]}.${
              isAnimated ? "gif" : "png"
            }`;
            if (!name) name = match[1];
          }
        } else if (refMsg.content) {
          const urlMatch = refMsg.content.match(/https?:\/\/\S+/);
          if (urlMatch) imageUrl = urlMatch[0];
        }
      }
    }
    else if (args[0] && args[0].startsWith("http")) {
      imageUrl = args[0];
      name = args[1] || null;
    }
    if (!imageUrl) {
      return message.reply(
        `${emojis.error} ${t("admin.addemoji_missing", lang, { prefix })}`
      );
    }
    if (!name) name = "emoji_" + Math.floor(Math.random() * 1000);
    name = name.replace(/[^a-zA-Z0-9_]/g, "_");
    if (name.length < 2) name += "_em";
    if (name.length > 32) name = name.substring(0, 32);
    const emoji = await message.guild.emojis.create({
      attachment: imageUrl,
      name: name,
    });
    await message.reply(`${emojis.success} ${t("admin.addemoji_success", lang, { emoji })}`);
  } catch (error) {
    if (error.code === 30008) {
      return message.reply(
        `${emojis.error} ${t("admin.addemoji_limit", lang)}`
      );
    } else if (error.code === 50035) {
      return message.reply(
        `${emojis.error} ${t("admin.addemoji_invalid", lang)}`
      );
    }
    console.error("Error in addemoji command:", error);
    await message.reply(`${emojis.error} ${t("admin.addemoji_error", lang)}`);
  }
}
module.exports = {
  name: "addemoji",
  description: "إضافة إيموجي للسيرفر",
  aliases: ["createemoji", "stealemoji"],
  execute,
};
