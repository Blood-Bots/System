const configProvider = require('../../../systems/core/configProvider');
const { buildNitroDashboard } = require('../../../utils/features/nitroUtils');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function getUserInfo(client, message, args) {
  let userMention;
  if (message.mentions.users.first()) {
    userMention = message.mentions.users.first();
  } else if (args[0]) {
    if (/^\d+$/.test(args[0])) {
      try {
        userMention = await client.users.fetch(args[0]);
      } catch (error) {
        return null;
      }
    } else {
      if (message.guild) {
        const member = message.guild.members.cache.find(m => 
          m.user.username.toLowerCase().includes(args[0].toLowerCase()) ||
          m.user.globalName?.toLowerCase().includes(args[0].toLowerCase()) ||
          m.displayName.toLowerCase().includes(args[0].toLowerCase())
        );
        if (member) {
          userMention = member.user;
        }
      }
    }
  } else {
    userMention = message.author;
  }
  return userMention;
}
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    const userMention = await getUserInfo(client, message, args);
    if (!userMention) {
      return message.reply(t("general.user_not_found", lang));
    }
    const result = await buildNitroDashboard(client, userMention, message.guild);
    if (result.error) {
      return message.reply(result.error);
    }
    await message.reply({ files: [{ attachment: result.buffer, name: "nitro-info.png" }] });
  } catch (error) {
    console.error('[Nitro Command] Error:', error);
    await message.reply(t("admin.cmd_error", lang));
  }
}
module.exports = { execute };
