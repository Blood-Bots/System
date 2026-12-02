const { PermissionFlagsBits } = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "resetwarns",
  description: "Delete ALL warnings in the server (Admin Only)",
  aliases: ["clearwarns", "resetwarnings"],
  permissions: [PermissionFlagsBits.Administrator],
  execute: async (client, message, args) => {
    if (!hasCommandAccess(message.member, "resetwarns")) {
      return;
    }
    const lang = getBotLang(configProvider);
    try {
      const result = await Warn.deleteMany({ guildId: message.guild.id });
      await message.reply(
        `${emojis.success} ${t("moderation.resetwarns_success", lang, { count: result.deletedCount })}`
      );
    } catch (error) {
      console.error("Error resetting warnings:", error);
      await message.reply(
        `${emojis.error} ${t("moderation.resetwarns_error", lang)}`
      );
    }
  },
};
