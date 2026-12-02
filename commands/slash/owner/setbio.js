const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("setbio")
    .setDescription("تغيير الوصف التعريفي للبوت (للأونر فقط) / Change the bot's About Me description (Owner only)")
    .setDMPermission(false)
    .addStringOption(option =>
      option
        .setName("text")
        .setDescription("الوصف الجديد للبوت / The new bio description")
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
      const bio = interaction.options.getString("text");
      await interaction.deferReply({ ephemeral: true });
      await interaction.client.application.edit({
        description: bio
      });
      await interaction.editReply(`${emojis.success} ${t("owner.setbio_success", lang)}`);
    } catch (error) {
      console.error("Error in setbio slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("owner.setbio_error", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("owner.setbio_error", lang)}`, ephemeral: true });
      }
    }
  },
};
