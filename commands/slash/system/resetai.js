const { SlashCommandBuilder } = require("discord.js");
const AIHistory = require('../../../models/automation/AIHistory');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("reset-ai")
    .setDescription("Reset your AI conversation history to clear context memory")
    .setDMPermission(false),
  async execute(interaction) {
    await this.slashExecute(interaction);
  },
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      await interaction.deferReply({ ephemeral: true });
      const userId = interaction.user.id;
      const result = await AIHistory.deleteOne({ userId });
      if (result.deletedCount === 0) {
        return await interaction.editReply({
          content: `${emojis.info} ${t("system.reset_ai_none", lang)}`,
        });
      }
      await interaction.editReply({
        content: `${emojis.success} ${t("system.reset_ai_success", lang)}`,
      });
    } catch (error) {
      console.error("[RESET AI COMMAND ERROR]:", error);
      await interaction.editReply({
        content: `${emojis.error} ${t("system.reset_ai_error", lang)}`,
      });
    }
  },
};
