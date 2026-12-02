const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { t, getBotLang } = require("../../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "dm")) {
      return;
    }
    let targetUser = null;
    let messageContent = "";
    if (args[0]) {
      if (message.mentions.users.first()) {
        targetUser = message.mentions.users.first();
        messageContent = message.content
          .replace(`${prefix}dm`, "")
          .replace(`<@${targetUser.id}>`, "")
          .replace(`<@!${targetUser.id}>`, "")
          .trim();
      } else if (/^\d+$/.test(args[0])) {
        try {
          targetUser = await client.users.fetch(args[0]);
          messageContent = message.content
            .replace(`${prefix}dm`, "")
            .replace(args[0], "")
            .trim();
        } catch (error) {
          return message.reply(`${emojis.error} ${t("admin.ban_user_not_found", lang)}`);
        }
      } else {
        return message.reply(
          `${emojis.error} ${t("admin.dm_specify_user", lang, { prefix })}`
        );
      }
    } else {
      return message.reply(
        `${emojis.error} ${t("admin.dm_specify_user", lang, { prefix })}`
      );
    }
    const attachments = Array.from(message.attachments.values());
    if (!messageContent && attachments.length === 0) {
      return message.reply(
        `${emojis.error} ${t("admin.dm_missing_content", lang)}`
      );
    }
    const sendOptions = {};
    if (messageContent) sendOptions.content = messageContent;
    if (attachments.length > 0) sendOptions.files = attachments;
    try {
      await targetUser.send(sendOptions);
      await message.reply(
        `${emojis.success} ${t("admin.dm_success", lang, { user: targetUser.tag })}`
      );
    } catch (error) {
      if (error.code === 50007) {
        await message.reply(
          `${emojis.error} ${t("admin.dm_closed", lang)}`
        );
      } else {
        await message.reply(`${emojis.error} ${t("admin.dm_error", lang)}`);
      }
    }
  } catch (error) {
    console.error("Error in dm command:", error);
    try {
      await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
    } catch (replyError) {
      console.error("Error sending error message:", replyError);
    }
  }
}
module.exports = {
  name: "dm",
  description: "إرسال رسالة خاصة لعضو",
  execute,
};
