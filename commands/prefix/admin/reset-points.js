const { PermissionFlagsBits } = require("discord.js");
const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  name: "reset-points",
  description: "تصفير نقاط الأعضاء (للإدارة فقط)",
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const owners = configProvider.getArray("OWNER_ID");
    const isOwner = owners.includes(message.author.id);
    const isAdmin = hasCommandAccess(message.member, "reset-points") || isOwner;

    if (!isAdmin) {
      return message.reply(`${emojis.error} ${t("admin.reset_points_admin", lang)}`);
    }

    try {
      const targetUser = message.mentions.users.first() || (args[0] && await client.users.fetch(args[0]).catch(() => null));
      if (targetUser) {
        await UserStats.updateOne(
          { guildId: message.guild.id, userId: targetUser.id },
          { $set: { points: 0 } }
        );
        message.reply(
          `${emojis.success} ${t("admin.reset_points_user", lang, { user: `<@${targetUser.id}>` })}`
        );
      } else {
        await UserStats.updateMany(
          { guildId: message.guild.id },
          { $set: { points: 0 } }
        );
        message.reply(
          `${emojis.success} ${t("admin.reset_points_all", lang)}`
        );
      }
    } catch (error) {
      console.error("Error resetting points:", error);
      message.reply(`${emojis.error} ${t("admin.reset_points_error", lang)}`);
    }
  },
};
