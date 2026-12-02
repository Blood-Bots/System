const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("greet")
    .setDescription("Toggle welcome message in this channel")
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("The channel to toggle greet in (optional)")
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const guildId = interaction.guild.id;
    const targetChannel = interaction.options.getChannel("channel") || interaction.channel;
    const channelId = targetChannel.id;
    let settings = await Greet.findOne({ guildId });
    if (!settings) {
      settings = new Greet({
        guildId,
        channels: [],
        deleteTime: 5,
        message: "Welcome To %server% , %user% !.",
      });
    }
    const index = settings.channels.indexOf(channelId);
    if (index !== -1) {
      settings.channels.splice(index, 1);
      await settings.save();
      return interaction.reply({
        content: `${emojis.success} ${t("greet.disabled", lang, { channel: `<#${channelId}>` })}`,
        ephemeral: true,
      });
    } else {
      settings.channels.push(channelId);
      await settings.save();
      return interaction.reply({
        content: `${emojis.success} ${t("greet.enabled", lang, { channel: `<#${channelId}>` })}`,
        ephemeral: true,
      });
    }
  },
};
