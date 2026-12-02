const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits, ChannelType } = require("discord.js");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "hide")) {
      return;
    }
    let target = message.mentions.channels.first() ||
      (args[0] && await message.guild.channels.fetch(args[0]).catch(() => null));
    if (!target) {
      target = message.channel;
    }
    if (target.type === ChannelType.GuildCategory) {
      return message.reply(
        `${emojis.error} ${t("admin.hide_category_err", lang)}`
      );
    }
    await target.permissionOverwrites.edit(message.guild.roles.everyone, {
      ViewChannel: false,
    });
    await message.reply(`${emojis.success} ${t("admin.hide_success", lang, { channel: target.toString() })}`);
  } catch (error) {
    console.error("Error in hide command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "hide",
  description: "إخفاء الروم عن الأعضاء",
  execute,
};
