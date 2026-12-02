const { PermissionFlagsBits, SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getCommandAccessPosition, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
      });
    }
    if (!hasCommandAccess(interaction.member, "role")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const target = interaction.options.getMember("user");
    const role = interaction.options.getRole("role");
    const action = interaction.options.getString("action") || "toggle";
    if (!target || !role) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.role_specify_user", lang, { prefix: "/" })}`,
      });
    }
    if (role.managed) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.role_managed", lang)}`,
      });
    }
    const botOwners = require('../../../systems/core/configProvider').getArray("OWNER_ID") || [];
    if (
      (role.permissions.has(PermissionFlagsBits.Administrator) ||
        role.permissions.has(PermissionFlagsBits.ManageGuild)) &&
      !botOwners.includes(interaction.user.id)
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.role_dangerous_perm", lang)}`,
        ephemeral: true,
      });
    }
    if (interaction.user.id !== interaction.guild.ownerId) {
      const execPos = getEffectiveHighestPosition(interaction.member);
      const rolePos = role.position;
      if (rolePos >= execPos) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.role_higher_than_user", lang)}`,
          ephemeral: true,
        });
      }
    }
    if (
      !interaction.guild.members.me.permissions.has(
        PermissionFlagsBits.ManageRoles
      )
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.role_bot_no_perm", lang)}`,
      });
    }
    if (interaction.guild.members.me.roles.highest.position <= role.position) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.role_higher_than_bot", lang)}`,
      });
    }
    if (target.id === interaction.guild.ownerId) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.role_owner_target", lang)}`,
      });
    }
    const hasRole = target.roles.cache.has(role.id);
    if (action === "add" || (!hasRole && action === "toggle")) {
      if (hasRole) {
        return interaction.reply({
          content: `${emojis.info} ${t("admin.role_already_has", lang)}`,
        });
      }
      await target.roles.add(role);
      await interaction.reply({
        content: `${emojis.success} ${t("admin.role_added", lang, { role: role.name, user: target.user.tag })}`,
      });
    } else if (action === "remove" || (hasRole && action === "toggle")) {
      if (!hasRole) {
        return interaction.reply({
          content: `${emojis.info} ${t("admin.role_does_not_have", lang)}`,
        });
      }
      await target.roles.remove(role);
      await interaction.reply({
        content: `${emojis.success} ${t("admin.role_removed", lang, { role: role.name, user: target.user.tag })}`,
      });
    }
  } catch (error) {
    console.error("Error in role slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("role")
  .setDescription("إعطاء أو إزالة رتبة من عضو")
  .addUserOption((option) =>
    option.setName("user").setDescription("العضو").setRequired(true)
  )
  .addRoleOption((option) =>
    option.setName("role").setDescription("الرتبة").setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName("action")
      .setDescription("الإجراء (add/remove/toggle)")
      .setRequired(false)
      .addChoices(
        { name: "إضافة", value: "add" },
        { name: "إزالة", value: "remove" },
        { name: "تبديل", value: "toggle" }
      )
  );
module.exports = { slashExecute, data };
