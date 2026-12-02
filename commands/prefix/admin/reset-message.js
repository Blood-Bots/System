const { PermissionFlagsBits } = require("discord.js");
const UserStats = require("../../../models/users/UserStats");
const DailyMessages = require("../../../models/users/DailyMessages");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { userCache } = require("../../../utils/core/cache");
const { statsEmitter } = require("../../../systems/core/stats/statsTracking");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "reset-message",
  aliases: ["reset-messages", "resetmessages", "resetmsg"],
  description: "تصفير رسايل الشخص أو جميع الأعضاء (للإدارة فقط)",
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const owners = configProvider.getArray("OWNER_ID");
    const isOwner = owners.includes(message.author.id);
    const isAdmin = hasCommandAccess(message.member, "reset-message") || isOwner;

    if (!isAdmin) {
      return message.reply(`${emojis.error} ${t("admin.reset_points_admin", lang)}`);
    }

    try {
      const targetUser = message.mentions.users.first() || (args[0] && await client.users.fetch(args[0]).catch(() => null));
      if (targetUser) {
        await UserStats.updateOne(
          { guildId: message.guild.id, userId: targetUser.id },
          {
            $set: {
              "messages.daily": 0,
              "messages.weekly": 0,
              "messages.total": 0,
              "messages.lastWeekly": 0
            }
          }
        );
        await DailyMessages.deleteMany({ guildId: message.guild.id, userId: targetUser.id }).catch(() => {});
        userCache.delete(`${message.guild.id}:${targetUser.id}`);
        if (statsEmitter) {
          statsEmitter.emit("messageStatsUpdated", {
            userId: targetUser.id,
            guildId: message.guild.id,
            messages: { daily: 0, weekly: 0, total: 0, lastWeekly: 0 }
          });
        }

        message.reply(
          `${emojis.success} ${t("admin.reset_msg_user", lang, { userId: targetUser.id })}`
        );
      } else {
        await UserStats.updateMany(
          { guildId: message.guild.id },
          {
            $set: {
              "messages.daily": 0,
              "messages.weekly": 0,
              "messages.total": 0,
              "messages.lastWeekly": 0
            }
          }
        );
        await DailyMessages.deleteMany({ guildId: message.guild.id }).catch(() => {});
        userCache.clear();
        message.reply(
          `${emojis.success} ${t("admin.reset_msg_all", lang)}`
        );
      }
    } catch (error) {
      console.error("Error resetting messages:", error);
      message.reply(`${emojis.error} ${t("admin.reset_msg_error", lang)}`);
    }
  },
};
