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
    if (!hasCommandAccess(message.member, "show-all")) {
      return;
    }
    const channels = message.guild.channels.cache.filter(
      (ch) => ch.type !== 4 
    );
    if (channels.size === 0) {
      return message.reply(`${emojis.info} ${t("admin.show_all_none", lang)}`);
    }
    const statusMsg = await message.reply(
      `${emojis.info} ${t("admin.show_all_progress", lang)}`
    );
    let shownCount = 0;
    let failedCount = 0;
    for (const channel of channels.values()) {
      try {
        await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
          ViewChannel: true,
        });
        shownCount++;
      } catch (error) {
        console.error(`[Show-All] Error showing channel ${channel.id}:`, error);
        failedCount++;
      }
    }
    await statusMsg.edit(
      `${emojis.success} ${t("admin.show_all_done", lang)}\n` +
        `${emojis.success} ${t("admin.show_all_count", lang, { count: shownCount })}\n` +
        (failedCount > 0 ? `${emojis.error} ${t("admin.show_all_failed", lang, { count: failedCount })}` : "")
    );
  } catch (error) {
    console.error("Error in show-all command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "show-all",
  description: "إظهار جميع الرومات",
  execute,
};
