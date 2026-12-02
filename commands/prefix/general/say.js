const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("general.say_guild_only", lang)}`);
    }
    if (!message.member?.permissions.has(PermissionFlagsBits.Administrator)) {
      return;
    }
    const prefixWithCommand = `${prefix}say `;
    const content = message.content
      .slice(
        message.content.indexOf(prefixWithCommand) + prefixWithCommand.length
      )
      .trim();
    const attachments = Array.from(message.attachments.values());
    if (!content && attachments.length === 0) {
      return message.reply(
        `${emojis.error} ${t("general.say_missing", lang, { prefix })}`
      );
    }
    await message.delete().catch(() => { });
    const sendOptions = {};
    if (content) {
      sendOptions.content = content;
    }
    if (attachments.length > 0) {
      sendOptions.files = attachments;
    }
    await message.channel.send(sendOptions);
  } catch (error) {
    console.error("Error in say command:", error);
    try {
      await message.reply(`${emojis.error} ${t("general.say_error", lang)}`);
    } catch (replyError) {
      console.error("Error sending error message:", replyError);
    }
  }
}
module.exports = {
  name: "say",
  description: "إرسال رسالة بواسطة البوت (للإدارة فقط)",
  execute,
};
