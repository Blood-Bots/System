const { PermissionFlagsBits } = require("discord.js");
const Giveaway = require('../../../models/features/Giveaway');
const { rerollGiveaway } = require('../../../utils/features/giveawayUtils');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "greroll",
  description: "إعادة سحب فائزين لجيف اواي منتهي (Reroll Giveaway)",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return;
    }
    const lang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";

    const messageId = args[0];
    const winnerCount = parseInt(args[1], 10) || 1;

    if (!messageId) {
      return message.reply(`${emojis.error} ${t("giveaway.greroll_usage", lang, { prefix })}`);
    }

    const giveaway = await Giveaway.findOne({ messageId, guildId: message.guildId });
    if (!giveaway) {
      return message.reply(`${emojis.error} ${t("giveaway.not_found", lang)}`);
    }

    try {
      const result = await rerollGiveaway(client, messageId, winnerCount);
      if (result.success) {
        await message.reply(`${emojis.success} ${t("giveaway.greroll_success", lang)}`);
      } else if (result.reason === "NO_ELIGIBLE") {
        await message.reply(`${emojis.error} ${t("giveaway.greroll_no_eligible", lang)}`);
      } else if (result.reason === "NO_REACTION") {
        await message.reply(`${emojis.error} ${t("giveaway.greroll_no_reaction", lang)}`);
      } else {
        await message.reply(`${emojis.error} ${t("giveaway.greroll_failed", lang)}`);
      }
    } catch (err) {
      console.error("[GREROLL ERROR]", err);
      await message.reply(`${emojis.error} ${t("giveaway.greroll_error", lang)}`);
    }
  },
};

