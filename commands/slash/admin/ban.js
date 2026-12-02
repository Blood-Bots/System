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
        content: `${emojis.error} ${t('admin.guild_only', lang)}`,
      });
    }
    if (!hasCommandAccess(interaction.member, "ban")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true,
      });
    }
    const target = interaction.options.getMember("user");
    const reason = interaction.options.getString("reason") || t('admin.ban_no_reason', lang);
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.ban_specify_user', lang, { prefix: '/' })}`,
      });
    }
    if (
      getEffectiveHighestPosition(interaction.member) <=
        getEffectiveHighestPosition(target) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.ban_higher_role", lang)}`,
      });
    }
    if (target.id === interaction.user.id) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.ban_self", lang)}`,
      });
    }
    if (!target.bannable) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.ban_not_bannable", lang)}`,
      });
    }
    await target.ban({ reason: `${interaction.user.tag}: ${reason}` });
    await interaction.reply({
      content: `${emojis.success} ${t("admin.ban_success_tag", lang, { user: target.user.tag })}${
        reason && reason !== t("admin.ban_no_reason", lang) ? t("admin.ban_reason_line", lang, { reason }) : ""
      }`,
    });
  } catch (error) {
    console.error("Error in ban slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("ban")
  .setDescription("حظر عضو من السيرفر")
  .addUserOption((option) =>
    option.setName("user").setDescription("العضو المراد حظره").setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName("reason")
      .setDescription("سبب الحظر (اختياري)")
      .setRequired(false)
  );
module.exports = { slashExecute, data };
