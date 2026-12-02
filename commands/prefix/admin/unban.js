const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "unban")) {
      return;
    }
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("admin.unban_specify_id", lang, { prefix })}`
      );
    }
    let targetId = args[0].replace(/[<@!>]/g, "");
    let userTag = null;
    const userInput = args[0];
    if (!/^\d{17,20}$/.test(targetId)) {
      const bans = await message.guild.bans.fetch().catch(() => new Map());
      const bannedUser = bans.find(
        (ban) =>
          ban.user.username.toLowerCase() === userInput.toLowerCase() ||
          ban.user.tag.toLowerCase() === userInput.toLowerCase()
      );
      if (!bannedUser) {
        return message.reply(
          `${emojis.error} ${t("admin.unban_not_found", lang)}`
        );
      }
      targetId = bannedUser.user.id;
      userTag = bannedUser.user.tag;
    }
    try {
      await message.guild.members.unban(targetId);
      if (!userTag) {
        try {
          const user = await client.users.fetch(targetId);
          userTag = user.tag;
        } catch (e) {
          userTag = targetId;
        }
      }
      await message.reply(`${emojis.success} ${t("admin.unban_success", lang, { user: userTag })}`);
    } catch (error) {
      if (error.code === 10026) {
        return message.reply(`${emojis.error} ${t("admin.unban_not_banned", lang)}`);
      }
      throw error;
    }
  } catch (error) {
    console.error("Error in unban command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "unban",
  description: "فك الحظر عن عضو",
  execute,
};
