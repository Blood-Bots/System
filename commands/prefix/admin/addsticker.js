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
    if (!hasCommandAccess(message.member, "addsticker")) {
      return;
    }
    let imageUrl = null;
    let name = args[0] || "sticker";
    let tags = args[1] || name;
    if (message.attachments.size > 0) {
      imageUrl = message.attachments.first().url;
    }
    else if (message.stickers.size > 0) {
      const sticker = message.stickers.first();
      imageUrl = sticker.url;
      if (!args[0]) name = sticker.name;
      if (!args[1]) tags = sticker.tags ? sticker.tags.join(",") : sticker.name;
    }
    else if (message.reference) {
      const refMsg = await message.fetchReference().catch(() => null);
      if (refMsg) {
        if (refMsg.attachments.size > 0) {
          imageUrl = refMsg.attachments.first().url;
        } else if (refMsg.stickers.size > 0) {
          const sticker = refMsg.stickers.first();
          imageUrl = sticker.url;
          if (!args[0]) name = sticker.name;
          if (!args[1])
            tags = sticker.tags ? sticker.tags.join(",") : sticker.name;
        } else if (refMsg.content) {
          const urlMatch = refMsg.content.match(/https?:\/\/\S+/);
          if (urlMatch) imageUrl = urlMatch[0];
        }
      }
    }
    else if (args[0] && args[0].startsWith("http")) {
      imageUrl = args[0];
      name = args[1] || "sticker";
      tags = args[2] || name;
    }
    if (!imageUrl) {
      return message.reply(
        `${emojis.error} ${t("admin.addsticker_missing", lang, { prefix })}`
      );
    }
    if (!name || name === "sticker")
      name = "sticker_" + Math.floor(Math.random() * 1000);
    if (!tags) tags = name;
    if (!tags || tags.length < 2) tags = name;

    const maxStickers = {
      0: 5,
      1: 15,
      2: 30,
      3: 60
    }[message.guild.premiumTier] || 5;

    const currentCount = message.guild.stickers.cache.size;
    if (currentCount >= maxStickers) {
      return message.reply(
        `${emojis.error} ${t("admin.addsticker_tier_limit", lang, { max: maxStickers })}`
      );
    }

    const sticker = await message.guild.stickers.create({
      file: imageUrl,
      name: name,
      tags: tags,
    });
    await message.reply(
      `${emojis.success} ${t("admin.addsticker_success", lang, { name: sticker.name })}`
    );
  } catch (error) {
    if (error.code === 30039) {
      return message.reply(
        `${emojis.error} ${t("admin.addsticker_limit", lang)}`
      ).catch(() => {});
    } else if (error.code === 50035) {
      return message.reply(
        `${emojis.error} ${t("admin.addsticker_invalid", lang)}`
      ).catch(() => {});
    } else if (error.code === 50046) {
      return message.reply(
        `${emojis.error} ${t("admin.addsticker_bad_asset", lang)}`
      ).catch(() => {});
    }
    console.error("Error in addsticker command:", error);
    await message.reply(
      `${emojis.error} ${t("admin.addsticker_error", lang)}`
    ).catch(() => {});
  }
}
module.exports = {
  name: "addsticker",
  description: "إضافة ستيكر للسيرفر",
  aliases: ["createsticker"],
  execute,
};
