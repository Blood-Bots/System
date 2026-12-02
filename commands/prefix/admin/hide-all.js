const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "hide-all")) {
      return;
    }
    const channels = message.guild.channels.cache.filter(
      (ch) => ch.type !== 4 
    );
    if (channels.size === 0) {
      return message.reply(`${emojis.info} ${t("admin.hide_all_none", lang)}`);
    }
    const statusMsg = await message.reply(
      `${emojis.info} ${t("admin.hide_all_progress", lang)}`
    );
    let hiddenCount = 0;
    let failedCount = 0;
    for (const channel of channels.values()) {
      try {
        await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
          ViewChannel: false,
        });
        hiddenCount++;
      } catch (error) {
        console.error(`[Hide-All] Error hiding channel ${channel.id}:`, error);
        failedCount++;
      }
    }
    await statusMsg.edit(
      `${emojis.success} ${t("admin.hide_all_done", lang)}\n` +
        `${emojis.success} ${t("admin.hide_all_count", lang, { count: hiddenCount })}\n` +
        (failedCount > 0 ? `${emojis.error} ${t("admin.hide_all_failed", lang, { count: failedCount })}` : "")
    );
  } catch (error) {
    console.error("Error in hide-all command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "hide-all",
  description: "إخفاء جميع الرومات",
  execute,
};
