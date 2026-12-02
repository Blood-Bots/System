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
    if (!hasCommandAccess(message.member, "mutevoice")) {
      return;
    }
    const target =
      message.mentions.members.first() ||
      (args[0] && (await message.guild.members.fetch(args[0]).catch(() => null)));
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.mutevoice_specify_user", lang, { prefix })}`
      );
    }
    if (
      getEffectiveHighestPosition(target) >=
      getEffectiveHighestPosition(message.member) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.mutevoice_higher_role", lang)}`
      );
    }
    if (!target.voice?.channel) {
      return message.reply(`${emojis.error} ${t("admin.voice_not_connected", lang)}`);
    }
    const reason = args.slice(1).join(" ") || t("admin.ban_no_reason", lang);
    try {
      await target.voice.setMute(true, `Mute voice by ${message.author.tag}: ${reason}`);
    } catch (e) {
      return message.reply(`${emojis.error} ${t("admin.mutevoice_failed", lang)}`);
    }
    return message.reply(
      `${emojis.success} ${t("admin.mutevoice_success", lang, { user: target.user.tag, reason })}`
    );
  } catch (error) {
    console.error("Error in mutevoice command:", error);
    return message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "mutevoice",
  description: "ميوت فويس (Server Mute)",
  execute,
};
