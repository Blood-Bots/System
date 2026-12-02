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
    if (!hasCommandAccess(message.member, "timeout")) {
      return;
    }
    const target =
      message.mentions.members.first() ||
      (args[0] &&
        (await message.guild.members.fetch(args[0]).catch(() => null)));
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.timeout_specify_user", lang, { prefix })}`
      );
    }
    if (
      getEffectiveHighestPosition(message.member) <= getEffectiveHighestPosition(target) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.timeout_higher_role", lang)}`
      );
    }
    if (target.id === message.author.id) {
      return message.reply(`${emojis.error} ${t("admin.timeout_self", lang)}`);
    }
    if (!target.moderatable) {
      return message.reply(`${emojis.error} ${t("admin.timeout_not_mod", lang)}`);
    }
    const durationStr = args[1] || "1h";
    const durationMatch = durationStr.match(/^(\d+)([smhd])$/i);
    if (!durationMatch) {
      return message.reply(
        `${emojis.error} ${t("admin.timeout_invalid_dur", lang)}`
      );
    }
    const amount = parseInt(durationMatch[1]);
    const unit = durationMatch[2].toLowerCase();
    let durationMs = 0;
    if (unit === "s") durationMs = amount * 1000;
    else if (unit === "m") durationMs = amount * 60 * 1000;
    else if (unit === "h") durationMs = amount * 60 * 60 * 1000;
    else if (unit === "d") durationMs = amount * 24 * 60 * 60 * 1000;
    if (durationMs > 28 * 24 * 60 * 60 * 1000) {
      return message.reply(`${emojis.error} ${t("admin.timeout_max_days", lang)}`);
    }
    const reason = args.slice(2).join(" ") || t("admin.ban_no_reason", lang);
    await target.timeout(durationMs, `${message.author.tag}: ${reason}`);
    await message.reply(
      `${emojis.success} ${t("admin.timeout_success", lang, { user: target.user.tag, duration: durationStr, reason })}`
    );
  } catch (error) {
    console.error("Error in timeout command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "timeout",
  description: "إسكات عضو لمدة معينة (Time out)",
  execute,
};
