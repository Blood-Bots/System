const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  data: new SlashCommandBuilder()
    .setName("reset-points")
    .setDescription("تصفير نقاط الأعضاء (للإدارة فقط) / Reset points of members (Admin only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("المستخدم المراد تصفير نقاطه (اتركه فارغاً لتصفير الجميع) / Target user (leave empty for all)")
        .setRequired(false)
    )
    .setDMPermission(false),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const owners = configProvider.getArray("OWNER_ID");
      const isOwner = owners.includes(interaction.user.id);
      const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) || isOwner;

      if (!isAdmin) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.reset_points_admin", lang)}`,
          ephemeral: true
        });
      }

      const targetUser = interaction.options.getUser("user");
      await interaction.deferReply({ ephemeral: true });

      if (targetUser) {
        await UserStats.updateOne(
          { guildId: interaction.guild.id, userId: targetUser.id },
          { $set: { points: 0 } }
        );
        await interaction.editReply(
          `${emojis.success} ${t("admin.reset_points_user", lang, { user: `<@${targetUser.id}>` })}`
        );
      } else {
        await UserStats.updateMany(
          { guildId: interaction.guild.id },
          { $set: { points: 0 } }
        );
        await interaction.editReply(
          `${emojis.success} ${t("admin.reset_points_all", lang)}`
        );
      }
    } catch (error) {
      console.error("Error in reset-points slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("admin.reset_points_error", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("admin.reset_points_error", lang)}`, ephemeral: true });
      }
    }
  },
};
