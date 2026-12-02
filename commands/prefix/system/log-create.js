const { isOwner, deny } = require('../../../utils/core/logCommandAccess');
const { setupServerLogs } = require('../../../systems/core/logSetupSystem');
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  name: 'log-create',
  aliases: ['log-creat'],
  description: 'إنشاء وتجهيز جميع قنوات اللوقات وربطها بالداشبورد تلقائياً',
  async execute(client, message) {
    const lang = getBotLang(configProvider);
    if (!message.guild) return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    if (!isOwner(message.author.id)) return deny(message);

    const role = message.mentions.roles.first() || null;
    const statusMsg = await message.reply(`${emojis.loading} ${t("system.log_create_progress", lang)}`).catch(() => null);

    try {
      const result = await setupServerLogs(message.guild, role);
      const roleLine = role ? t("system.log_create_role_line", lang, { role: role.toString() }) : '';
      const replyText = `${emojis.success} ${t("system.log_create_done", lang, {
        category: result.categoryName,
        total: result.totalChannels,
        created: result.createdCount,
        events: result.linkedEventsCount,
        roleLine
      })}`;

      if (statusMsg) {
        return statusMsg.edit(replyText).catch(() => message.reply(replyText));
      }
      return message.reply(replyText);
    } catch (err) {
      const errorText = err.message === 'MISSING_MANAGE_CHANNELS'
        ? t("system.log_create_no_perm", lang)
        : `${emojis.error} ${t("system.log_create_error", lang)}`;
      if (statusMsg) {
        return statusMsg.edit(errorText).catch(() => message.reply(errorText));
      }
      return message.reply(errorText);
    }
  }
};
