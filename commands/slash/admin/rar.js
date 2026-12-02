const configProvider = require('../../../systems/core/configProvider');
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("rar")
    .setDescription("إزالة جميع الرتب من عضو معين (Remove All Roles)")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("العضو المراد إزالة رتبه")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const target = interaction.options.getMember("user");
      const client = interaction.client;
      if (!hasCommandAccess(interaction.member, "role")) {
        return interaction.reply({
          content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
          ephemeral: true,
        });
      }
      if (!target) {
        return interaction.reply({
          content: `${emojis.error} ${t("moderation.prison_not_in_guild", lang)}`,
          ephemeral: true,
        });
      }
      const isOwner = interaction.user.id === interaction.guild.ownerId;
      const execEffPos = getEffectiveHighestPosition(interaction.member);
      const targetEffPos = getEffectiveHighestPosition(target);
      const botEffPos = getEffectiveHighestPosition(interaction.guild.members.me);
      if (!isOwner) {
        if (targetEffPos >= execEffPos && target.id !== interaction.user.id) {
          return interaction.reply({
            content: `${emojis.error} ${t("admin.rar_higher_role", lang)}`,
            ephemeral: true,
          });
        }
      }
      if (target.id === interaction.guild.ownerId) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.rar_owner", lang)}`,
          ephemeral: true,
        });
      }
      if (botEffPos <= targetEffPos && target.id !== client.user.id) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.rar_bot_higher", lang)}`,
          ephemeral: true,
        });
      }
      const botHighestPos = interaction.guild.members.me.roles.highest.position;
      const rolesToRemove = target.roles.cache.filter(role => 
        role.id !== interaction.guild.id && 
        !role.managed &&
        role.position < botHighestPos &&
        (isOwner || role.position < execEffPos)
      );
      if (rolesToRemove.size === 0) {
        return interaction.reply({
          content: `${emojis.info} ${t("admin.rar_no_removable", lang)}`,
          ephemeral: true,
        });
      }
      await interaction.deferReply();
      try {
        const roleIds = Array.from(rolesToRemove.keys());
        await target.roles.remove(roleIds, `RAR slash command by ${interaction.user.tag}`);
        await interaction.editReply({
          content: `${emojis.success} ${t("admin.rar_success", lang, { count: rolesToRemove.size, target })}`,
        });
      } catch (err) {
        console.error("[RAR Slash] Error removing roles:", err);
        await interaction.editReply({
          content: `${emojis.error} ${t("admin.rar_error", lang, { error: err.message })}`,
        });
      }
    } catch (error) {
      console.error("Error in rar slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("admin.cmd_error", lang)}`).catch(() => {});
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("admin.cmd_error", lang)}`, ephemeral: true }).catch(() => {});
      }
    }
  },
};
