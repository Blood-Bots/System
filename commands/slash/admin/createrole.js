const { PermissionFlagsBits, SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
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
    if (!hasCommandAccess(interaction.member, "createrole")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    if (
      !interaction.guild.members.me.permissions.has(
        PermissionFlagsBits.ManageRoles
      )
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.createrole_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const input = interaction.options.getString("name");
    const roleNames = input
      .split("\n")
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
    if (roleNames.length === 0) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.createrole_specify_name", lang)}`,
        ephemeral: true,
      });
    }
    await interaction.deferReply();
    let createdCount = 0;
    let failedCount = 0;
    for (const name of roleNames) {
      if (name.length > 100) {
        failedCount++;
        continue;
      }
      try {
        await interaction.guild.roles.create({
          name: name,
          hoist: true,
          reason: `Created by ${interaction.user.tag} (slash command)`,
        });
        createdCount++;
      } catch (e) {
        console.error(`Slash createrole failed for ${name}:`, e);
        failedCount++;
      }
    }
    let summary = `${emojis.success} ${t("admin.createrole_done", lang)}`;
    if (createdCount > 0)
      summary += `${emojis.success} ${t("admin.createrole_created_count", lang, { count: createdCount })}`;
    if (failedCount > 0)
      summary += `${emojis.error} ${t("admin.createrole_failed_count", lang, { count: failedCount })}`;
    await interaction.editReply({ content: summary });
  } catch (error) {
    console.error("Error in createrole slash command:", error);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: `${emojis.error} ${t("admin.createrole_error", lang)}`,
        ephemeral: true,
      });
    } else {
      await interaction.editReply({ content: `${emojis.error} ${t("admin.createrole_error", lang)}` });
    }
  }
}
const data = new SlashCommandBuilder()
  .setName("createrole")
  .setDescription("إنشاء رتبة جديدة (يمكنك نسخ ولصق قائمة أسماء مفصولة بأسطر)")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("اسم الرتبة (أو قائمة أسماء)")
      .setRequired(true)
  );
module.exports = { slashExecute, data };
