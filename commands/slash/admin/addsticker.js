const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("addsticker")
    .setDescription("إضافة ستيكر للسيرفر")
    .addAttachmentOption((option) =>
      option
        .setName("image")
        .setDescription("صورة الستيكر (PNG/APNG)")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("name").setDescription("اسم الستيكر").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("tags").setDescription("التاقات (للبحث)").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuildExpressions),
  async execute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const image = interaction.options.getAttachment("image");
      const name = interaction.options.getString("name");
      const tags = interaction.options.getString("tags");
      if (
        !interaction.guild.members.me.permissions.has(
          PermissionFlagsBits.ManageGuildExpressions
        ) &&
        !interaction.guild.members.me.permissions.has(
          PermissionFlagsBits.ManageEmojisAndStickers
        )
      ) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.addemoji_no_perm", lang)}`,
          ephemeral: true,
        });
      }
      const maxStickers = {
        0: 5,
        1: 15,
        2: 30,
        3: 60
      }[interaction.guild.premiumTier] || 5;

      const currentCount = interaction.guild.stickers.cache.size;
      if (currentCount >= maxStickers) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.addsticker_tier_limit", lang, { max: maxStickers })}`,
          ephemeral: true,
        });
      }

      await interaction.deferReply();
      const sticker = await interaction.guild.stickers.create({
        file: image.url,
        name: name,
        tags: tags,
      });
      await interaction.editReply(
        `${emojis.success} ${t("admin.addsticker_success", lang, { name: sticker.name })}`
      );
    } catch (error) {
      if (error.code === 30039) {
        return interaction.editReply(
          `${emojis.error} ${t("admin.addsticker_limit", lang)}`
        ).catch(() => {});
      } else if (error.code === 50035) {
        return interaction.editReply(
          `${emojis.error} ${t("admin.addsticker_invalid", lang)}`
        ).catch(() => {});
      }
      console.error("Error in addsticker slash:", error);
      await interaction.editReply(
        `${emojis.error} ${t("admin.addsticker_error", lang)}`
      ).catch(() => {});
    }
  },
};
