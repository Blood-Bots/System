const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const { PermissionFlagsBits } = require("discord.js");
const configProvider = require('../../../systems/core/configProvider');
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "setlevel")) {
      return;
    }
    const prefix = configProvider.get("PREFIX", "$");
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("admin.setlevel_usage", lang, { prefix })}`
      );
    }
    let targetUser = message.mentions.users.first();
    let userArg = args[0];
    if (!targetUser) {
      const isLongNumeric = /^\d{17,20}$/.test(userArg);
      if (isLongNumeric) {
        targetUser = await client.users.fetch(userArg).catch(() => null);
      }
    }
    if (!targetUser) {
      return message.reply(`${emojis.error} ${t("admin.ban_user_not_found", lang)}`);
    }
    const userId = targetUser.id;
    const guildId = message.guild.id;
    const type = args[1]?.toLowerCase(); 
    if (!type) {
      return message.reply(`${emojis.error} ${t("admin.setlevel_specify_type", lang)}`);
    }
    if (type === "reset") {
      await UserStats.findOneAndUpdate(
        { userId, guildId },
        {
          $set: {
            "messages.total": 0,
            "voice.total": 0
          }
        },
        { upsert: true }
      );
      return message.reply(`${emojis.success} ${t("admin.setlevel_reset_done", lang, { userId })}`);
    }
    if (type !== "chat" && type !== "voice") {
      return message.reply(`${emojis.error} ${t("admin.setlevel_invalid_type", lang)}`);
    }
    const levelStr = args[2];
    if (!levelStr) {
      return message.reply(`${emojis.error} ${t("admin.setlevel_missing_num", lang)}`);
    }
    const newLevel = parseInt(levelStr);
    if (isNaN(newLevel) || newLevel < 0) {
      return message.reply(`${emojis.error} ${t("admin.setlevel_invalid_num", lang)}`);
    }
    if (type === "chat") {
      await UserStats.findOneAndUpdate(
        { userId, guildId },
        { $set: { "messages.total": newLevel * 300 } },
        { upsert: true }
      );
      return message.reply(`${emojis.success} ${t("admin.setlevel_chat_done", lang, { userId, level: newLevel, total: newLevel * 300 })}`);
    } else {
      await UserStats.findOneAndUpdate(
        { userId, guildId },
        { $set: { "voice.total": newLevel * 5400000 } },
        { upsert: true }
      );
      const hoursText = (newLevel * 1.5).toFixed(1);
      return message.reply(`${emojis.success} ${t("admin.setlevel_voice_done", lang, { userId, level: newLevel, hours: hoursText })}`);
    }
  } catch (error) {
    console.error("Error in setlevel command:", error);
    message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "setlevel",
  description: "تعديل أو تصفير لفل الشات أو الصوت لعضو",
  aliases: ["levelset", "adjustlevel"],
  execute
};
