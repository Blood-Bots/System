const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("setavatar")
    .setDescription("تغيير صورة البوت (للأونر فقط) / Change the bot's avatar image (Owner only)")
    .setDMPermission(false)
    .addAttachmentOption(option =>
      option
        .setName("image")
        .setDescription("الصورة الجديدة للبوت / The new avatar image")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const owners = (process.env.OWNER_ID || "").split(",").map(id => id.trim());
      if (!owners.includes(interaction.user.id)) {
        return interaction.reply({
          content: `${emojis.error} ${t("owner.only", lang)}`,
          ephemeral: true
        });
      }
      const attachment = interaction.options.getAttachment("image");
      if (!attachment.contentType?.startsWith("image/")) {
        return interaction.reply({
          content: `${emojis.error} ${t("owner.setavatar_missing", lang)}`,
          ephemeral: true
        });
      }
      await interaction.deferReply({ ephemeral: true });
      await interaction.client.user.setAvatar(attachment.url);
      await interaction.editReply(`${emojis.success} ${t("owner.setavatar_success", lang)}`);
    } catch (error) {
      console.error("Error in setavatar slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("owner.setavatar_error", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("owner.setavatar_error", lang)}`, ephemeral: true });
      }
    }
  },
};
