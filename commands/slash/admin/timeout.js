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
    if (!hasCommandAccess(interaction.member, "timeout")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const target = interaction.options.getMember("user");
    const durationStr = interaction.options.getString("duration") || "1h";
    const reason = interaction.options.getString("reason") || t("admin.ban_no_reason", lang);
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.timeout_specify_user", lang, { prefix: "/" })}`,
        ephemeral: true,
      });
    }
    if (
      getEffectiveHighestPosition(interaction.member) <=
        getEffectiveHighestPosition(target) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.timeout_higher_role", lang)}`,
        ephemeral: true,
      });
    }
    if (target.id === interaction.user.id) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.timeout_self", lang)}`,
        ephemeral: true,
      });
    }
    if (!target.moderatable) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.timeout_not_mod", lang)}`,
        ephemeral: true,
      });
    }
    const durationMatch = durationStr.match(/^(\d+)([smhd])$/i);
    if (!durationMatch) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.timeout_invalid_dur", lang)}`,
        ephemeral: true,
      });
    }
    const amount = parseInt(durationMatch[1]);
    const unit = durationMatch[2].toLowerCase();
    let durationMs = 0;
    if (unit === "s") durationMs = amount * 1000;
    else if (unit === "m") durationMs = amount * 60 * 1000;
    else if (unit === "h") durationMs = amount * 60 * 60 * 1000;
    else if (unit === "d") durationMs = amount * 24 * 60 * 60 * 1000;
    if (durationMs > 28 * 24 * 60 * 60 * 1000) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.timeout_max_days", lang)}`,
        ephemeral: true,
      });
    }
    await target.timeout(durationMs, `${interaction.user.tag}: ${reason}`);
    await interaction.reply({
      content: `${emojis.success} ${t("admin.timeout_success", lang, { user: target.user.tag, duration: durationStr, reason })}`,
    });
  } catch (error) {
    console.error("Error in timeout slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("timeout")
  .setDescription("تايم آوت عضو")
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("العضو المراد تايم آوته")
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName("duration")
      .setDescription("المدة (مثال: 1h, 30m, 1d)")
      .setRequired(false)
  )
  .addStringOption((option) =>
    option
      .setName("reason")
      .setDescription("السبب (اختياري)")
      .setRequired(false)
  );
module.exports = { slashExecute, data };
