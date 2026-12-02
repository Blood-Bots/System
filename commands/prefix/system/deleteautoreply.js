const { PermissionFlagsBits } = require("discord.js");
const AutoReply = require('../../../models/automation/AutoReply');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "deleteautoreply",
  description: "حذف رد تلقائي معين",
  aliases: ["removeautoreply", "مسح_رد", "delete_reply"],
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    try {
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return;
      }
      const triggerToDelete = args.join(" ");
      if (!triggerToDelete) {
        return message.reply(`${emojis.error} ${t("system.del_ar_missing", lang)}`);
      }
      const deleted = await AutoReply.findOneAndDelete({
        guildId: message.guild.id,
        trigger: triggerToDelete,
      });
      if (deleted) {
        return message.reply(
          `${emojis.success} ${t("system.del_ar_success", lang, { trigger: triggerToDelete })}`
        );
      } else {
        return message.reply(
          `${emojis.error} ${t("system.del_ar_not_found", lang)}`
        );
      }
    } catch (error) {
      console.error("Error in deleteautoreply command:", error);
      await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
    }
  },
};
