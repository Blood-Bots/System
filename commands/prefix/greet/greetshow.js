const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "greetshow",
  description: "Show greet settings",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator))
      return;
    const lang = getBotLang(configProvider);
    const guildId = message.guild.id;
    const settings = await Greet.findOne({ guildId });
    if (!settings || !settings.channels.length) {
      return message.reply(`${emojis.info} ${t("greet.show_none", lang)}`);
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
    return message.reply({ embeds: [embed] });
  },
};
