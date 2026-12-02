const { PermissionFlagsBits } = require("discord.js");
const AutoReply = require('../../../models/automation/AutoReply');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "clearautoreply",
  description: "حذف جميع الردود التلقائية للسيرفر",
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    try {
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return;
      }
      if (!message.guild) {
        return message.reply(
          `${emojis.error} ${t("admin.guild_only", lang)}`
        );
      }
      const confirmation = await message.reply(
        `${emojis.warn} ${t("system.clear_ar_confirm", lang)}`
      );
      const filter = (m) =>
        m.author.id === message.author.id &&
        m.content.toLowerCase() === "confirm";
      try {
        await message.channel.awaitMessages({
          filter,
          max: 1,
          time: 15000,
          errors: ["time"],
        });
        const result = await AutoReply.deleteMany({
          guildId: message.guild.id,
        });
        await message.reply(
          `${emojis.success} ${t("system.clear_ar_success", lang, { count: result.deletedCount })}`
        );
      } catch (e) {
        await message.reply(`${emojis.info} ${t("system.clear_ar_cancelled", lang)}`);
      }
    } catch (error) {
      console.error("Error in clearautoreply command:", error);
      await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
    }
  },
};
