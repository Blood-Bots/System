const {
  SlashCommandBuilder,
  PermissionFlagsBits,
} = require("discord.js");
const Giveaway = require('../../../models/features/Giveaway');
const { rerollGiveaway } = require('../../../utils/features/giveawayUtils');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("greroll")
    .setDescription("Reroll winners for an ended giveaway")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName("message_id")
        .setDescription("Message ID of the giveaway")
        .setRequired(true)
    )
    .addIntegerOption((option) =>
      option
        .setName("winners")
        .setDescription("Number of winners to reroll (default 1)")
        .setMinValue(1)
        .setMaxValue(20)
        .setRequired(false)
    ),

  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const messageId = interaction.options.getString("message_id").trim();
    const winnerCount = interaction.options.getInteger("winners") || 1;

    const giveaway = await Giveaway.findOne({ messageId, guildId: interaction.guildId });
    if (!giveaway) {
      return interaction.reply({
        content: `${emojis.error} ${t("giveaway.not_found", lang)}`,
        ephemeral: true,
      });
    }

    await interaction.deferReply();

    try {
      const result = await rerollGiveaway(interaction.client, messageId, winnerCount);
      if (result.success) {
        await interaction.editReply(`${emojis.success} ${t("giveaway.greroll_success", lang)}`);
      } else if (result.reason === "NO_ELIGIBLE") {
        await interaction.editReply(`${emojis.error} ${t("giveaway.greroll_no_eligible", lang)}`);
      } else if (result.reason === "NO_REACTION") {
        await interaction.editReply(`${emojis.error} ${t("giveaway.greroll_no_reaction", lang)}`);
      } else {
        await interaction.editReply(`${emojis.error} ${t("giveaway.greroll_failed", lang)}`);
      }
    } catch (err) {
      console.error("[GREROLL SLASH ERROR]", err);
      await interaction.editReply(`${emojis.error} ${t("giveaway.greroll_error", lang)}`);
    }
  },
};

