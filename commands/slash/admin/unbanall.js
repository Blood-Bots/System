const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true,
      });
    }
    if (!hasCommandAccess(interaction.member, "unbanall")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    await interaction.deferReply();
    try {
      const bans = await interaction.guild.bans.fetch();
      const totalBans = bans.size;
      if (totalBans === 0) {
        return interaction.editReply({
          content: `${emojis.info} ${t("admin.unbanall_none", lang)}`,
        });
      }
      const statusMsg = await interaction.editReply({
        content: `${emojis.info} ${t("admin.unbanall_progress", lang)}`,
      });
      let unbannedCount = 0;
      let failedCount = 0;
      for (const [userId, ban] of bans) {
        try {
          await interaction.guild.members.unban(userId);
          unbannedCount++;
        } catch (error) {
          console.error(`[UNBANALL] Error unbanning user ${userId}:`, error);
          failedCount++;
        }
      }
      await interaction.editReply({
        content:
          `${emojis.success} ${t("admin.unbanall_done", lang)}\n\n` +
          `${emojis.success} ${t("admin.unbanall_count", lang, { count: unbannedCount })}\n` +
          (failedCount > 0
            ? `${emojis.error} ${t("admin.unbanall_failed", lang, { count: failedCount })}`
            : ""),
      });
    } catch (error) {
      console.error("[UNBANALL] Error:", error);
      await interaction.editReply({
        content: `${emojis.error} ${t("admin.unbanall_error", lang, { message: error.message })}`,
      });
    }
  } catch (error) {
    console.error("Error in unbanall slash command:", error);
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({
          content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
        });
      } else {
        await interaction.reply({
          content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
          ephemeral: true,
        });
      }
    } catch (replyError) {
      console.error("Error sending error message:", replyError);
    }
  }
}
const data = new SlashCommandBuilder()
  .setName("unbanall")
  .setDescription("فك الحظر عن جميع المحظيورين (Unban All)");
module.exports = { slashExecute, data };
