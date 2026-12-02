const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { TEXT_MUTED_ROLE_ID } = require("../../../config/rolePermissions");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true,
      });
    }
    if (!hasCommandAccess(interaction.member, "unmute")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    if (!TEXT_MUTED_ROLE_ID) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_no_role_cfg", lang)}`,
        ephemeral: true,
      });
    }
    const target = interaction.options.getMember("user");
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.unmute_specify_user", lang, { prefix: "/" })}`,
        ephemeral: true,
      });
    }
    if (
      getEffectiveHighestPosition(target) >=
      getEffectiveHighestPosition(interaction.member) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.unmute_higher_role", lang)}`,
        ephemeral: true,
      });
    }
    const mutedRole =
      interaction.guild.roles.cache.get(TEXT_MUTED_ROLE_ID) ||
      (await interaction.guild.roles.fetch(TEXT_MUTED_ROLE_ID).catch(() => null));
    if (!mutedRole) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_role_not_found", lang)}`,
        ephemeral: true,
      });
    }
    const me = interaction.guild.members.me;
    if (!me) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_bot_member_err", lang)}`,
        ephemeral: true,
      });
    }
    if (me.roles.highest.position <= mutedRole.position) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.unmute_bot_lower", lang)}`,
        ephemeral: true,
      });
    }
    if (!target.manageable) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.unmute_not_manageable", lang)}`,
        ephemeral: true,
      });
    }
    if (!target.roles.cache.has(mutedRole.id)) {
      return interaction.reply({
        content: `${emojis.info} ${t("admin.unmute_not_muted", lang)}`,
        ephemeral: true,
      });
    }
    await target.roles.remove(mutedRole, `Unmute (text) by ${interaction.user.tag}`);
    return interaction.reply({
      content: `${emojis.success} ${t("admin.unmute_success", lang, { user: target.user.tag })}`,
      ephemeral: true,
    });
  } catch (error) {
    console.error("Error in unmute (text) slash command:", error);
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
  .setName("unmute")
  .setDescription("فك ميوت شات (إزالة رول muted)")
  .addUserOption((option) =>
    option.setName("user").setDescription("العضو").setRequired(true)
  );
module.exports = { slashExecute, data };
