const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    const sendTemp = async (content) => {
      const msg = await message.reply(content);
      setTimeout(() => {
        msg.delete().catch(() => { });
        message.delete().catch(() => { });
      }, 3000);
    };
    if (!message.guild) {
      return sendTemp(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "unlock")) {
      return;
    }
    const channel = message.mentions.channels.first() ||
      (args[0] && await message.guild.channels.fetch(args[0]).catch(() => null)) ||
      message.channel;
    if (!channel.isTextBased()) {
      return sendTemp(`${emojis.error} ${t("admin.text_only", lang)}`);
    }
    const everyonePerms = channel.permissionsFor(message.guild.roles.everyone);
    const canSend = everyonePerms.has(PermissionFlagsBits.SendMessages);
    if (canSend) {
      return sendTemp(`${emojis.error} ${t("admin.unlock_already", lang)}`);
    }
    await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
      SendMessages: true,
    });
    await sendTemp(`${emojis.success} ${t("admin.unlock_success", lang, { channel: channel.toString() })}`);
  } catch (error) {
    console.error("Error in unlock command:", error);
    const msg = await message.reply(
      `${emojis.error} ${t("admin.cmd_error", lang)}`
    );
    setTimeout(() => {
      msg.delete().catch(() => { });
      message.delete().catch(() => { });
    }, 3000);
  }
}
module.exports = {
  name: "unlock",
  description: "فتح الروم (السماح بالكتابة)",
  execute,
};
