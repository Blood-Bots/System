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
    if (!hasCommandAccess(message.member, "ban")) {
      return;
    }
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("admin.ban_specify_user", lang, { prefix })}`
      );
    }
    let target = null;
    const targetUserId = args[0].replace(/[<@!>]/g, "");
    let user = null;
    if (args[0].startsWith("<@") && args[0].endsWith(">")) {
      target = await message.guild.members
        .fetch(targetUserId)
        .catch(() => null);
      user = await client.users.fetch(targetUserId).catch(() => null);
    } else if (/^\d+$/.test(args[0])) {
      try {
        user = await client.users.fetch(targetUserId);
        target = await message.guild.members
          .fetch(targetUserId)
          .catch(() => null);
        if (!target) {
          const reason = args.slice(1).join(" ") || t("admin.ban_no_reason", lang);
          await message.guild.members.ban(targetUserId, {
            reason: `${message.author.tag}: ${reason}`,
          });
          return message.reply(
            `${emojis.success} ${t("admin.ban_success", lang, { user: user.tag, id: targetUserId, reason })}`
          );
        }
      } catch (error) {
        return message.reply(`${emojis.error} ${t("admin.ban_user_not_found", lang)}`);
      }
    } else {
      return message.reply(
        `${emojis.error} ${t("admin.ban_specify_user", lang, { prefix })}`
      );
    }
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.ban_specify_user", lang, { prefix })}`
      );
    }
    if (
      getEffectiveHighestPosition(message.member) <= getEffectiveHighestPosition(target) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.ban_higher_role", lang)}`
      );
    }
    if (target.id === message.author.id) {
      return message.reply(`${emojis.error} ${t("admin.ban_self", lang)}`);
    }
    if (!target.bannable) {
      return message.reply(`${emojis.error} ${t("admin.ban_not_bannable", lang)}`);
    }
    const noReason = t("admin.ban_no_reason", lang);
    const reason = args.slice(1).join(" ") || noReason;
    await target.ban({ reason: `${message.author.tag}: ${reason}` });
    await message.reply(
      `${emojis.success} ${t("admin.ban_success_tag", lang, { user: target.user.tag })}${
        reason !== noReason ? t("admin.ban_reason_line", lang, { reason }) : ""
      }`
    );
  } catch (error) {
    console.error("Error in ban command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "ban",
  description: "حظر عضو من السيرفر",
  execute,
};
