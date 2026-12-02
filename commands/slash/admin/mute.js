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
    if (!hasCommandAccess(interaction.member, "mute")) {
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
    const reason = interaction.options.getString("reason") || t("admin.ban_no_reason", lang);
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_specify_user", lang, { prefix: "/" })}`,
        ephemeral: true,
      });
    }
    if (
      getEffectiveHighestPosition(target) >=
      getEffectiveHighestPosition(interaction.member) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_higher_role", lang)}`,
        ephemeral: true,
      });
    }
    const mutedRole = await interaction.guild.roles
      .fetch(TEXT_MUTED_ROLE_ID)
      .catch(() => null);
    if (!mutedRole) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_role_not_found", lang)}`,
        ephemeral: true,
      });
    }
    if (mutedRole.managed) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_role_managed", lang)}`,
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
        content: `${emojis.error} ${t("admin.mute_bot_lower", lang)}`,
        ephemeral: true,
      });
    }
    if (target.id === interaction.guild.ownerId) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_owner", lang)}`,
        ephemeral: true,
      });
    }
    if (!target.manageable) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mute_not_manageable", lang)}`,
        ephemeral: true,
      });
    }
    if (target.roles.cache.has(mutedRole.id)) {
      return interaction.reply({
        content: `${emojis.info} ${t("admin.mute_already", lang)}`,
        ephemeral: true,
      });
    }
    await target.roles.add(
      mutedRole,
      `Mute (text) by ${interaction.user.tag}: ${reason}`
    );
    return interaction.reply({
      content: `${emojis.success} ${t("admin.mute_success", lang, { user: target.user.tag, reason })}`,
      ephemeral: true,
    });
  } catch (error) {
    console.error("Error in mute (text) slash command:", error);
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
  .setName("mute")
  .setDescription("ميوت شات (إضافة رول muted)")
  .addUserOption((option) =>
    option.setName("user").setDescription("العضو").setRequired(true)
  )
  .addStringOption((option) =>
    option.setName("reason").setDescription("السبب (اختياري)").setRequired(false)
  );
module.exports = { slashExecute, data };
