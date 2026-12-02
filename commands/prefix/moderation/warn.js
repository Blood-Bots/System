const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
function generateWarnId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}
module.exports = {
  name: "warn",
  description: "Warn a user",
  args: true,
  usage: "<user> [reason]",
  permissions: [PermissionFlagsBits.ManageMessages],
  execute: async (client, message, args) => {
    if (!message.guild) return;
    if (!hasCommandAccess(message.member, "warn")) {
      return;
    }
    const lang = getBotLang(configProvider);
    const targetUser =
      message.mentions.users.first() || (args[0] && await client.users.fetch(args[0]).catch(() => null));
    if (!targetUser) {
      return message.reply(
        `${emojis.error} ${t("moderation.warn_specify_user", lang)}`
      );
    }
    const reason = args.slice(1).join(" ") || t("moderation.warn_no_reason", lang);
    if (targetUser.bot) {
      return message.reply(`${emojis.error} ${t("moderation.warn_bot", lang)}`);
    }
    if (targetUser.id === message.author.id) {
      return message.reply(`${emojis.error} ${t("moderation.warn_self", lang)}`);
    }
    const targetMember = await message.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (targetMember) {
      if (
        getEffectiveHighestPosition(targetMember) >=
        getEffectiveHighestPosition(message.member) &&
        message.author.id !== message.guild.ownerId
      ) {
        return message.reply(
          `${emojis.error} ${t("moderation.warn_higher_role", lang)}`
        );
      }
    }
    try {
      const warnId = generateWarnId();
      const newWarn = new Warn({
        warnId,
        guildId: message.guild.id,
        userId: targetUser.id,
        moderatorId: message.author.id,
        reason,
        date: new Date(),
      });
      await newWarn.save();
      await message.reply(
        `${emojis.success} Warned <@${targetUser.id
        }> for: **${reason}** (ID: \`${warnId}\`)`
      );
      try {
        const dmEmbed = new EmbedBuilder()
          .setColor("Red")
          .setTitle(`${emojis.warning} You have been warned`)
          .addFields(
            { name: "Server", value: message.guild.name, inline: true },
            { name: "Moderator", value: message.author.tag, inline: true },
            { name: "Reason", value: reason }
          )
          .setFooter({ text: `Warn ID: ${warnId}` })
          .setTimestamp();
        await targetUser.send({ embeds: [dmEmbed] }).catch(() => { });
      } catch (err) {
      }
    } catch (error) {
      console.error("Error creating warning:", error);
      await message.reply(
        `${emojis.error} An error occurred while adding the warning.`
      );
    }
  },
};
