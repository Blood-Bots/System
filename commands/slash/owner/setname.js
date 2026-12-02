const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("setname")
    .setDescription("تغيير اسم البوت (للأونر فقط) / Change the bot's username (Owner only)")
    .setDMPermission(false)
    .addStringOption(option =>
      option
        .setName("name")
        .setDescription("الاسم الجديد للبوت / The new bot username")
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
      const newName = interaction.options.getString("name");
      await interaction.deferReply({ ephemeral: true });
      await interaction.client.user.setUsername(newName);
      await interaction.editReply(`${emojis.success} ${t("owner.setname_success", lang, { name: newName })}`);
    } catch (error) {
      console.error("Error in setname slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("owner.setname_error", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("owner.setname_error", lang)}`, ephemeral: true });
      }
    }
  },
};
