const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
} = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("greetshow")
    .setDescription("Show greet settings")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const guildId = interaction.guild.id;
    const settings = await Greet.findOne({ guildId });
    if (!settings || !settings.channels.length) {
      return interaction.reply({
        content: `${emojis.info} ${t("greet.show_none", lang)}`,
        ephemeral: true,
      });
    }
    const embed = new EmbedBuilder()
      .setTitle(t("greet.show_title", lang))
      .setColor("Blue")
      .addFields(
        {
          name: t("greet.show_channels", lang),
          value: settings.channels.map((id) => `<#${id}>`).join(", ") || "None",
        },
        { name: t("greet.show_time", lang), value: `${settings.deleteTime}s`, inline: true },
        { name: t("greet.show_message", lang), value: settings.message, inline: false }
      );
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
