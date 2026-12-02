const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "unbanall")) {
      return;
    }
    const statusMsg = await message.reply(
      `${emojis.info} ${t("admin.unbanall_progress", lang)}`
    );
    try {
      const bans = await message.guild.bans.fetch();
      const totalBans = bans.size;
      if (totalBans === 0) {
        await statusMsg.edit(`${emojis.info} ${t("admin.unbanall_none", lang)}`);
        return;
      }
      let unbannedCount = 0;
      let failedCount = 0;
      for (const [userId, ban] of bans) {
        try {
          await message.guild.members.unban(userId);
          unbannedCount++;
        } catch (error) {
          console.error(`[UNBANALL] Error unbanning user ${userId}:`, error);
          failedCount++;
        }
      }
      await statusMsg.edit(
        `${emojis.success} ${t("admin.unbanall_done", lang)}\n\n` +
        `${emojis.success} ${t("admin.unbanall_count", lang, { count: unbannedCount })}\n` +
        (failedCount > 0
          ? `${emojis.error} ${t("admin.unbanall_failed", lang, { count: failedCount })}`
          : "")
      );
    } catch (error) {
      console.error("[UNBANALL] Error:", error);
      await statusMsg.edit(
        `${emojis.error} ${t("admin.unbanall_error", lang, { message: error.message })}`
      );
    }
  } catch (error) {
    console.error("[UNBANALL] Error in unbanall command:", error);
    try {
      await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
    } catch (replyError) {
      console.error("Error sending error message:", replyError);
    }
  }
}
module.exports = {
  name: "unbanall",
  description: "فك الحظر عن جميع المحظيورين (Unban All)",
  execute,
};
