const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("addemoji")
    .setDescription("إضافة إيموجي للسيرفر")
    .addAttachmentOption((option) =>
      option.setName("image").setDescription("صورة الإيموجي").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("name").setDescription("اسم الإيموجي").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuildExpressions),
  async execute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const image = interaction.options.getAttachment("image");
      let name = interaction.options.getString("name");
      name = name.replace(/[^a-zA-Z0-9_]/g, "_");
      if (name.length < 2) name += "_em";
      if (name.length > 32) name = name.substring(0, 32);
      if (!interactivePermissionCheck(interaction)) return;
      await interaction.deferReply();
      const emoji = await interaction.guild.emojis.create({
        attachment: image.url,
        name: name,
      });
      await interaction.editReply(
        `${emojis.success} ${t("admin.addemoji_success", lang, { emoji })}`
      );
    } catch (error) {
      console.error("Error in addemoji slash:", error);
      if (error.code === 30008) {
        return interaction.editReply(
          `${emojis.error} ${t("admin.addemoji_limit", lang)}`
        );
      }
      await interaction.editReply(
        `${emojis.error} ${t("admin.addemoji_error", lang)}`
      );
    }
  },
};
function interactivePermissionCheck(interaction) {
  if (
    !interaction.guild.members.me.permissions.has(
      PermissionFlagsBits.ManageGuildExpressions
    ) &&
    !interaction.guild.members.me.permissions.has(
      PermissionFlagsBits.ManageEmojisAndStickers
    )
  ) {
    interaction.reply({
      content: `${emojis.error} ${t("admin.addemoji_no_perm", getBotLang(configProvider))}`,
      ephemeral: true,
    });
    return false;
  }
  return true;
}
