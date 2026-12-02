const { PermissionFlagsBits } = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  name: "removewarn",
  description: "Remove a warning by ID",
  aliases: ["delwarn", "unwarn"],
  args: true,
  usage: "<warnId>",
  permissions: [PermissionFlagsBits.ManageMessages],
  execute: async (client, message, args) => {
    if (!message.guild) return;
    if (!hasCommandAccess(message.member, "removewarn")) {
      return;
    }
    const lang = getBotLang(configProvider);
    const warnId = args[0];
    if (!warnId) {
      return message.reply(`${emojis.error} ${t("moderation.removewarn_specify_id", lang)}`);
    }
    try {
      const deleted = await Warn.findOneAndDelete({
        guildId: message.guild.id,
        warnId: warnId,
      });
      if (!deleted) {
        return message.reply(
          `${emojis.error} ${t("moderation.removewarn_not_found", lang, { warnId })}`
        );
      }
      await message.reply(
        `${emojis.success} ${t("moderation.removewarn_success", lang, { warnId, user: `<@${deleted.userId}>` })}`
      );
    } catch (error) {
      console.error("Error removing warning:", error);
      await message.reply(
        `${emojis.error} ${t("moderation.removewarn_error", lang)}`
      );
    }
  },
};
