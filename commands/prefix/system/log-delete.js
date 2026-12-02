const { isOwner, deny } = require('../../../utils/core/logCommandAccess');
const { deleteServerLogs } = require('../../../systems/core/logSetupSystem');
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  name: 'log-delete',
  aliases: ['log-del', 'detlog'],
  description: 'حذف جميع قنوات اللوقات وتفريغها من الداشبورد',
  async execute(client, message) {
    const lang = getBotLang(configProvider);
    if (!message.guild) return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    if (!isOwner(message.author.id)) return deny(message);

    const statusMsg = await message.reply(`${emojis.loading} ${t("system.log_delete_progress", lang)}`).catch(() => null);

    try {
      const result = await deleteServerLogs(message.guild);
      const replyText = `${emojis.success} ${t("system.log_delete_done", lang, { count: result.deletedCount })}`;
      if (statusMsg) {
        return statusMsg.edit(replyText).catch(() => message.reply(replyText));
      }
      return message.reply(replyText);
    } catch (err) {
      const errorText = `${emojis.error} ${t("system.log_delete_error", lang)}`;
      if (statusMsg) {
        return statusMsg.edit(errorText).catch(() => message.reply(errorText));
      }
      return message.reply(errorText);
    }
  }
};
