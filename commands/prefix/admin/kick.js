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
    if (!hasCommandAccess(message.member, "kick")) {
      return;
    }
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("admin.kick_specify_user", lang, { prefix })}`
      );
    }
    let target = null;
    const targetUserId = args[0].replace(/[<@!>]/g, "");
    if (args[0].startsWith("<@") && args[0].endsWith(">")) {
      target = await message.guild.members
        .fetch(targetUserId)
        .catch(() => null);
    } else if (/^\d+$/.test(args[0])) {
      try {
        target = await message.guild.members.fetch(targetUserId);
      } catch (error) {
        return message.reply(
          `${emojis.error} ${t("admin.kick_user_not_found", lang)}`
        );
      }
    } else {
      return message.reply(
        `${emojis.error} ${t("admin.kick_specify_user", lang, { prefix })}`
      );
    }
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.kick_specify_user", lang, { prefix })}`
      );
    }
    if (
      getEffectiveHighestPosition(message.member) <= getEffectiveHighestPosition(target) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.kick_higher_role", lang)}`
      );
    }
    if (target.id === message.author.id) {
      return message.reply(`${emojis.error} ${t("admin.kick_self", lang)}`);
    }
    if (!target.kickable) {
      return message.reply(`${emojis.error} ${t("admin.kick_not_kickable", lang)}`);
    }
    const noReason = t("admin.ban_no_reason", lang);
    const reason = args.slice(1).join(" ") || noReason;
    await target.kick(`${message.author.tag}: ${reason}`);
    await message.reply(
      `${emojis.success} ${t("admin.kick_success_tag", lang, { user: target.user.tag })}${
        reason !== noReason ? t("admin.ban_reason_line", lang, { reason }) : ""
      }`
    );
  } catch (error) {
    console.error("Error in kick command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "kick",
  description: "طرد عضو من السيرفر",
  execute,
};
