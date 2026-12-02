const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("removewarn")
    .setDescription("Remove a warning by ID")
    .addStringOption((option) =>
      option
        .setName("id")
        .setDescription("The Warn ID to remove")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    if (!hasCommandAccess(interaction.member, "removewarn")) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.who_no_perm", lang)}`
      );
    }
    const warnId = interaction.options.getString("id");
    try {
      const deleted = await Warn.findOneAndDelete({
        guildId: interaction.guild.id,
        warnId: warnId,
      });
      if (!deleted) {
        return interaction.editReply(
          `${emojis.error} ${t("moderation.removewarn_not_found", lang, { warnId })}`
        );
      }
      await interaction.editReply(
        `${emojis.success} ${t("moderation.removewarn_success", lang, { warnId, user: `<@${deleted.userId}>` })}`
      );
    } catch (error) {
      console.error("Error removing warning:", error);
      await interaction.editReply(
        `${emojis.error} ${t("moderation.removewarn_error", lang)}`
      );
    }
  },
};
