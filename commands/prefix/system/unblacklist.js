const { PermissionFlagsBits } = require("discord.js");
const { removeFromBlacklist } = require('../../../systems/moderation/blacklistSystem');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "unblacklist",
  description: "إلغاء حظر عضو من استخدام البوت",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return;
    }
    const lang = getBotLang(configProvider);
    const targetUser =
      message.mentions.users.first() ||
      (await client.users.fetch(args[0]).catch(() => null));
    if (!targetUser) {
      return message.reply(
        `${emojis.error} ${t("system.blacklist_specify_user", lang)}`
      );
    }
    const removed = removeFromBlacklist(targetUser.id);
    if (removed) {
      message.reply(
        `${emojis.success} ${t("system.unblacklist_success", lang, { user: targetUser.tag })}`
      );
    } else {
      message.reply(
        `${emojis.error} ${t("system.unblacklist_not_found", lang, { user: targetUser.tag })}`
      );
    }
  },
};
