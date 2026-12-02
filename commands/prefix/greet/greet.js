const { PermissionFlagsBits } = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "greet",
  description: "Toggle welcome message in this channel",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator))
      return;
    const lang = getBotLang(configProvider);
    const guildId = message.guild.id;
    const targetChannel = message.mentions.channels.first() ||
      (args[0] && await message.guild.channels.fetch(args[0]).catch(() => null)) ||
      message.channel;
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
      return message.reply(`${emojis.success} ${t("greet.disabled", lang, { channel: `<#${channelId}>` })}`);
    } else {
      settings.channels.push(channelId);
      await settings.save();
      return message.reply(`${emojis.success} ${t("greet.enabled", lang, { channel: `<#${channelId}>` })}`);
    }
  },
};
