const { SlashCommandBuilder } = require("discord.js");
const { afk } = require('../../../utils/features/afk');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("afk")
    .setDescription("Set your status to AFK | ضع حالتك كغائب")
    .addStringOption((option) =>
      option
        .setName("reason")
        .setDescription("The reason for being AFK | سبب الغياب")
        .setRequired(false)
    ),
  async slashExecute(interaction) {
    const reason = (interaction.options.getString("reason") || "AFK")
      .replace(/@everyone/g, "@\u200beveryone")
      .replace(/@here/g, "@\u200bhere");
    afk.set(interaction.user.id, {
      time: Date.now(),
      reason,
    });
    const lang = getBotLang(configProvider);
    return interaction.reply({
      content: t("general.afk_set", lang, { user: interaction.user.displayName, reason }),
      allowedMentions: { parse: [] }
    });
  },
};
