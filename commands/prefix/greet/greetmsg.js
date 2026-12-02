const { PermissionFlagsBits } = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "greetmsg",
  description: "Set the welcome message",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator))
      return;
    const lang = getBotLang(configProvider);
    const guildId = message.guild.id;
    const newMsg = args.join(" ");
    if (!newMsg)
      return message.reply(`${emojis.error} ${t("greet.msg_missing", lang)}`);
    await Greet.findOneAndUpdate(
      { guildId },
      { message: newMsg },
      { upsert: true, returnDocument: 'after' }
    );
    return message.reply(`${emojis.success} ${t("greet.msg_updated", lang, { msg: newMsg })}`);
  },
};
