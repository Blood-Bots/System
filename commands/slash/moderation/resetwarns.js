const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("resetwarns")
    .setDescription("Delete ALL warnings in the server (Admin Only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    try {
      const result = await Warn.deleteMany({ guildId: interaction.guild.id });
      await interaction.editReply(
        `${emojis.success} ${t("moderation.resetwarns_success", lang, { count: result.deletedCount })}`
      );
    } catch (error) {
      console.error("Error resetting warnings:", error);
      await interaction.editReply(
        `${emojis.error} ${t("moderation.resetwarns_error", lang)}`
      );
    }
  },
};
