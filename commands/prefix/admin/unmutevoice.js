const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "unmutevoice")) {
      return;
    }
    const target =
      message.mentions.members.first() ||
      (args[0] && (await message.guild.members.fetch(args[0]).catch(() => null)));
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.unmutevoice_specify_user", lang, { prefix })}`
      );
    }
    if (
      getEffectiveHighestPosition(target) >=
      getEffectiveHighestPosition(message.member) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.unmutevoice_higher_role", lang)}`
      );
    }
    if (!target.voice?.channel) {
      return message.reply(`${emojis.error} ${t("admin.voice_not_connected", lang)}`);
    }
    try {
      await target.voice.setMute(false, `Unmute voice by ${message.author.tag}`);
    } catch (e) {
      return message.reply(`${emojis.error} ${t("admin.unmutevoice_failed", lang)}`);
    }
    return message.reply(`${emojis.success} ${t("admin.unmutevoice_success", lang, { user: target.user.tag })}`);
  } catch (error) {
    console.error("Error in unmutevoice command:", error);
    return message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "unmutevoice",
  description: "فك ميوت فويس (Server Unmute)",
  execute,
};
