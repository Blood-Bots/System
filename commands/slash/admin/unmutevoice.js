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
    if (!hasCommandAccess(interaction.member, "unmutevoice")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const target = interaction.options.getMember("user");
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.unmutevoice_specify_user", lang, { prefix: "/" })}`,
        ephemeral: true,
      });
    }
    if (
      getEffectiveHighestPosition(target) >=
      getEffectiveHighestPosition(interaction.member) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.unmutevoice_higher_role", lang)}`,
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
      await target.voice.setMute(false, `Unmute voice by ${interaction.user.tag}`);
    } catch (e) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.unmutevoice_failed", lang)}`,
        ephemeral: true,
      });
    }
    return interaction.reply({
      content: `${emojis.success} ${t("admin.unmutevoice_success", lang, { user: target.user.tag })}`,
      ephemeral: true,
    });
  } catch (error) {
    console.error("Error in unmutevoice slash command:", error);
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
  .setName("unmutevoice")
  .setDescription("فك ميوت فويس (Server Unmute)")
  .addUserOption((option) =>
    option.setName("user").setDescription("العضو").setRequired(true)
  );
module.exports = { slashExecute, data };
