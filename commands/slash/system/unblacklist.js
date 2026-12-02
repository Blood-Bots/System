const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { removeFromBlacklist } = require('../../../systems/moderation/blacklistSystem');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("unblacklist")
    .setDescription("Remove a user from the blacklist")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("The user to unblacklist")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    const lang = getBotLang(configProvider);
    const targetUser = interaction.options.getUser("user");
    const removed = removeFromBlacklist(targetUser.id);
    if (removed) {
      await interaction.reply({
        content: `${emojis.success} ${t("system.unblacklist_success", lang, { user: targetUser.tag })}`,
      });
    } else {
      await interaction.reply({
        content: `${emojis.error} ${t("system.unblacklist_not_found", lang, { user: targetUser.tag })}`,
        ephemeral: true,
      });
    }
  },
};
