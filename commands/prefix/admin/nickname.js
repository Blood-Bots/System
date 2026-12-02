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
    if (!hasCommandAccess(message.member, "nickname")) {
      return;
    }
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("admin.nick_specify", lang, { prefix })}`
      );
    }
    let target = null;
    let nicknameArgs = args;
    if (message.mentions.members.first()) {
      target = message.mentions.members.first();
      nicknameArgs = args.slice(1); 
    } else if (/^\d{17,19}$/.test(args[0])) {
      target = await message.guild.members.fetch(args[0]).catch(() => null);
      if (target) {
        nicknameArgs = args.slice(1); 
      }
    }
    if (!target) {
      target = message.member;
      nicknameArgs = args; 
    }
    const isSelf = target.id === message.author.id;
    if (!isSelf) {
      if (
        getEffectiveHighestPosition(message.member) <= getEffectiveHighestPosition(target) &&
        message.author.id !== message.guild.ownerId
      ) {
        return message.reply(
          `${emojis.error} ${t("admin.nick_higher_role", lang)}`
        );
      }
    }
    if (!target.manageable) {
      return message.reply(`${emojis.error} ${t("admin.nick_not_manageable", lang)}`);
    }
    const nickname = nicknameArgs.join(" ").trim();
    const newNickname = nickname || null;
    if (newNickname && newNickname.length > 32) {
      return message.reply(
        `${emojis.error} ${t("admin.nick_too_long", lang)}`
      );
    }
    await target.setNickname(newNickname, `Changed by ${message.author.tag}`);
    if (newNickname) {
      if (isSelf) {
        await message.reply(
          `${emojis.success} ${t("admin.nick_changed_self", lang, { nick: newNickname })}`
        );
      } else {
        await message.reply(
          `${emojis.success} ${t("admin.nick_changed_other", lang, { user: target.user.tag, nick: newNickname })}`
        );
      }
    } else {
      if (isSelf) {
        await message.reply(
          `${emojis.success} ${t("admin.nick_reset_self", lang)}`
        );
      } else {
        await message.reply(
          `${emojis.success} ${t("admin.nick_reset_other", lang, { user: target.user.tag })}`
        );
      }
    }
  } catch (error) {
    console.error("Error in nickname command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "nickname",
  description: "تغيير لقب عضو",
  execute,
};
