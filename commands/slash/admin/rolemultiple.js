const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { logCommandUsage } = require('../../../utils/core/logger');
const { runMassRole } = require('../../../utils/features/massRoleRunner');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true
      });
    }
    if (!hasCommandAccess(interaction.member, "role")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true
      });
    }
    const action = interaction.options.getString("action");
    const targetType = interaction.options.getString("target");
    const role = interaction.options.getRole("role");
    logCommandUsage(interaction.client, {
      user: interaction.user,
      commandName: "rolemultiple",
      channelName: interaction.channel?.name || "Unknown",
      guildName: interaction.guild.name,
      args: `action: ${action}, target: ${targetType}, role: ${role.name}`,
      type: "Slash",
    });
    if (role.position >= interaction.guild.members.me.roles.highest.position) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.role_higher_than_bot", lang)}`,
        ephemeral: true
      });
    }
    if (role.managed) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.rm_role_managed", lang)}`,
        ephemeral: true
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
    await interaction.deferReply();
    const result = await runMassRole({
      guild: interaction.guild,
      executor: interaction.user,
      action,
      targetType,
      role,
      sendInitial: (payload) => interaction.editReply(payload),
      fallbackEdit: (payload) => interaction.editReply(payload),
    });

    if (result.alreadyRunning) {
      return interaction.editReply(`${emojis.error} ${t("admin.rm_already_running", lang)}`);
    }
    if (result.empty) {
      const noMembersText = action === "give"
        ? t("admin.rm_empty_give", lang)
        : t("admin.rm_empty_remove", lang);
      return interaction.editReply(`${emojis.info} ${noMembersText}`);
    }
  } catch (error) {
    console.error("Error in rolemultiple slash command:", error);
    if (interaction.deferred) {
      await interaction.editReply(`${emojis.error} ${t("admin.cmd_error", lang)}`).catch(() => { });
    } else {
      await interaction.reply({
        content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
        ephemeral: true
      }).catch(() => { });
    }
  }
}
const data = new SlashCommandBuilder()
  .setName("rolemultiple")
  .setDescription("إعطاء أو إزالة رتبة من مجموعة من الأعضاء")
  .addStringOption(option =>
    option.setName("action")
      .setDescription("الإجراء المطلوب")
      .setRequired(true)
      .addChoices(
        { name: "إعطاء (Give)", value: "give" },
        { name: "إزالة (Remove)", value: "remove" }
      )
  )
  .addStringOption(option =>
    option.setName("target")
      .setDescription("الأعضاء المستهدفين")
      .setRequired(true)
      .addChoices(
        { name: "الجميع (All)", value: "all" },
        { name: "البشر فقط (Humans)", value: "humans" },
        { name: "البوتات فقط (Bots)", value: "bots" }
      )
  )
  .addRoleOption(option =>
    option.setName("role")
      .setDescription("الرتبة المراد إعطاءها أو إزالتها")
      .setRequired(true)
  );
module.exports = { slashExecute, data };
