const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const { addPoints } = require('../../../systems/core/statsSystem');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "managepoints",
  description: "إضافة أو خصم نقاط من عضو (Admin Only)",
  aliases: ["addpoints", "removepoints", "mpoints"],
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const owners = configProvider.getArray("OWNER_ID");
    const isOwner = owners.includes(message.author.id);
    const isAdmin = hasCommandAccess(message.member, "managepoints") || isOwner;

    if (!isAdmin) {
      return message.reply(`${emojis.error} ${t("admin.reset_points_admin", lang)}`);
    }

    const action = args[0]?.toLowerCase();
    const targetUser =
      message.mentions.users.first() || (args[1] && await message.client.users.fetch(args[1]).catch(() => null));
    const amount = parseInt(args[2]);

    if (!["add", "remove"].includes(action) || !targetUser || isNaN(amount)) {
      return message.reply(
        `${emojis.error} ${t("admin.mp_usage", lang, { prefix: configProvider.get("PREFIX") })}`
      );
    }

    if (targetUser.bot) {
      return message.reply(`${emojis.error} ${t("admin.mp_bot", lang)}`);
    }

    const finalAmount = action === "add" ? amount : -amount;
    const newPoints = await addPoints(
      targetUser.id,
      message.guild.id,
      finalAmount
    );

    const key = action === "add" ? "admin.managepoints_added" : "admin.managepoints_removed";
    message.reply(
      `${emojis.success} ${t(key, lang, { amount, user: targetUser.username, total: newPoints })}`
    );
  },
};
