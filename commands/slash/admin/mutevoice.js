const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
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
    if (!hasCommandAccess(interaction.member, "mutevoice")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const target = interaction.options.getMember("user");
    const reason = interaction.options.getString("reason") || t("admin.ban_no_reason", lang);
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mutevoice_specify_user", lang, { prefix: "/" })}`,
        ephemeral: true,
      });
    }
    if (
      getEffectiveHighestPosition(target) >=
      getEffectiveHighestPosition(interaction.member) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mutevoice_higher_role", lang)}`,
        ephemeral: true,
      });
    }
    if (!target.voice?.channel) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.voice_not_connected", lang)}`,
        ephemeral: true,
      });
    }
    try {
      await target.voice.setMute(true, `Mute voice by ${interaction.user.tag}: ${reason}`);
    } catch (e) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mutevoice_failed", lang)}`,
        ephemeral: true,
      });
    }
    return interaction.reply({
      content: `${emojis.success} ${t("admin.mutevoice_success", lang, { user: target.user.tag, reason })}`,
      ephemeral: true,
    });
  } catch (error) {
    console.error("Error in mutevoice slash command:", error);
    if (interaction.replied || interaction.deferred) {
      return interaction.followUp({
        content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
        ephemeral: true,
      });
    }
    return interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      ephemeral: true,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("mutevoice")
  .setDescription("ميوت فويس (Server Mute)")
  .addUserOption((option) =>
    option.setName("user").setDescription("العضو").setRequired(true)
  )
  .addStringOption((option) =>
    option.setName("reason").setDescription("السبب (اختياري)").setRequired(false)
  );
module.exports = { slashExecute, data };
