const { PermissionFlagsBits } = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "greetdel",
  description: "Set auto-delete time for welcome messages",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator))
      return;
    const lang = getBotLang(configProvider);
    const guildId = message.guild.id;
    const seconds = parseInt(args[0]);
    if (isNaN(seconds) || seconds < 1 || seconds > 15) {
      return message.reply(
        `${emojis.error} ${t("greet.del_invalid", lang)}`
      );
    }
    await Greet.findOneAndUpdate(
      { guildId },
      { deleteTime: seconds },
      { upsert: true, returnDocument: 'after' }
    );
    return message.reply(`${emojis.success} ${t("greet.del_set", lang, { seconds })}`);
  },
};
