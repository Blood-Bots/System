const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Set or turn off slowmode for the channel")
    .addIntegerOption((option) =>
      option
        .setName("duration")
        .setDescription("Select slowmode duration")
        .setRequired(true)
        .addChoices(
          { name: "Off", value: 0 },
          { name: "5 seconds", value: 5 },
          { name: "10 seconds", value: 10 },
          { name: "15 seconds", value: 15 },
          { name: "30 seconds", value: 30 },
          { name: "1 minute", value: 60 },
          { name: "2 minutes", value: 120 },
          { name: "5 minutes", value: 300 },
          { name: "10 minutes", value: 600 },
          { name: "15 minutes", value: 900 },
          { name: "30 minutes", value: 1800 },
          { name: "1 hour", value: 3600 },
          { name: "2 hours", value: 7200 },
          { name: "6 hours", value: 21600 }
        )
    )
    .addChannelOption((option) =>
      option
        .setName("channel")
        .setDescription("Channel to change slowmode (Default: current channel)")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    if (!hasCommandAccess(interaction.member, "slowmode")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }

    const durationSeconds = interaction.options.getInteger("duration");
    const targetChannel = interaction.options.getChannel("channel") || interaction.channel;

    if (!targetChannel || !targetChannel.setRateLimitPerUser) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.slowmode_not_supported", lang)}`,
        ephemeral: true,
      });
    }

    try {
      await targetChannel.setRateLimitPerUser(durationSeconds);

      if (durationSeconds === 0) {
        return interaction.reply({
          content: `${emojis.success} ${t("moderation.slowmode_disabled", lang, { channel: targetChannel })}`,
        });
      }

      return interaction.reply({
        content: `${emojis.success} ${t("moderation.slowmode_set", lang, { channel: targetChannel, seconds: durationSeconds })}`,
      });
    } catch (error) {
      console.error("Error setting slowmode in slash command:", error);
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.slowmode_error", lang)}`,
        ephemeral: true,
      });
    }
  },
};
