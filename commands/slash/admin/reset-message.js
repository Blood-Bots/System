const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const UserStats = require("../../../models/users/UserStats");
const DailyMessages = require("../../../models/users/DailyMessages");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { userCache } = require("../../../utils/core/cache");
const { statsEmitter } = require("../../../systems/core/stats/statsTracking");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("reset-message")
    .setDescription("تصفير رسايل الشخص أو جميع الأعضاء (للإدارة فقط) / Reset messages of members (Admin only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("المستخدم المراد تصفير رسايله (اتركه فارغاً لتصفير الجميع) / Target user (leave empty for all)")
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
          {
            $set: {
              "messages.daily": 0,
              "messages.weekly": 0,
              "messages.total": 0,
              "messages.lastWeekly": 0
            }
          }
        );
        await DailyMessages.deleteMany({ guildId: interaction.guild.id, userId: targetUser.id }).catch(() => {});
        userCache.delete(`${interaction.guild.id}:${targetUser.id}`);
        if (statsEmitter) {
          statsEmitter.emit("messageStatsUpdated", {
            userId: targetUser.id,
            guildId: interaction.guild.id,
            messages: { daily: 0, weekly: 0, total: 0, lastWeekly: 0 }
          });
        }

        await interaction.editReply(
          `${emojis.success} ${t("admin.reset_msg_user", lang, { userId: targetUser.id })}`
        );
      } else {
        await UserStats.updateMany(
          { guildId: interaction.guild.id },
          {
            $set: {
              "messages.daily": 0,
              "messages.weekly": 0,
              "messages.total": 0,
              "messages.lastWeekly": 0
            }
          }
        );
        await DailyMessages.deleteMany({ guildId: interaction.guild.id }).catch(() => {});
        userCache.clear();
        await interaction.editReply(
          `${emojis.success} ${t("admin.reset_msg_all", lang)}`
        );
      }
    } catch (error) {
      console.error("Error in reset-message slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("admin.reset_msg_error", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("admin.reset_msg_error", lang)}`, ephemeral: true });
      }
    }
  },
};
