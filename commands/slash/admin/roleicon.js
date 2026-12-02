const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("roleicon")
    .setDescription("تغيير أيقونة رتبة معينة (تتطلب لفل 2)")
    .addRoleOption((option) =>
      option.setName("role").setDescription("الرتبة").setRequired(true)
    )
    .addAttachmentOption((option) =>
      option
        .setName("icon")
        .setDescription("صورة الأيقونة (اتركها فارغة للحذف)")
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  async execute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const role = interaction.options.getRole("role");
      const icon = interaction.options.getAttachment("icon");
      if (
        !interaction.guild.features.includes("ROLE_ICONS") &&
        interaction.guild.premiumTier < 2
      ) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.roleicon_tier_req", lang)}`,
          ephemeral: true,
        });
      }
      if (
        getEffectiveHighestPosition(interaction.member) <= role.position &&
        interaction.user.id !== interaction.guild.ownerId
      ) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.roleicon_higher_role", lang)}`,
          ephemeral: true,
        });
      }
      if (!role.editable) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.roleicon_bot_higher", lang)}`,
          ephemeral: true,
        });
      }
      await interaction.deferReply();
      if (icon) {
        let iconSource = icon.url;
        const isGif = icon.contentType?.includes("gif") || icon.name?.toLowerCase().endsWith(".gif");
        if (isGif) {
          try {
            const fetch = require("node-fetch");
            const { createCanvas, loadImage } = require("canvas");
            const response = await fetch(icon.url);
            const buffer = await response.buffer();
            const img = await loadImage(buffer);
            const canvas = createCanvas(img.width, img.height);
            const ctx = canvas.getContext("2d");
            ctx.clearRect(0, 0, img.width, img.height);
            ctx.drawImage(img, 0, 0);
            iconSource = canvas.toBuffer("image/png");
          } catch (convError) {
            console.error("[ROLEICON] Error converting animated GIF to transparent PNG:", convError);
            iconSource = icon.url;
          }
        }
        await role.setIcon(iconSource);
        await interaction.editReply(
          `${emojis.success} ${t("admin.roleicon_updated", lang, { role: role.name })}`
        );
      } else {
        await role.setIcon(null);
        await interaction.editReply(
          `${emojis.success} ${t("admin.roleicon_removed", lang, { role: role.name })}`
        );
      }
    } catch (error) {
      console.error("Error in roleicon slash command:", error);
      const errLang = getBotLang(configProvider);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: `${emojis.error} ${t("admin.roleicon_error", errLang)}`,
          ephemeral: true,
        });
      } else {
        await interaction.editReply(
          `${emojis.error} ${t("admin.roleicon_exec_error", errLang)}`
        );
      }
    }
  },
};
