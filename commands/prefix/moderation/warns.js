const { EmbedBuilder } = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  name: "warns",
  description: "View warnings for a user or list all warned users",
  aliases: ["warnings"],
  usage: "[user]",
  execute: async (client, message, args) => {
    if (!hasCommandAccess(message.member, "warn")) {
      return;
    }
    const lang = getBotLang(configProvider);
    if (args.length > 0) {
      const targetUser = message.mentions.users.first() || (args[0] && await client.users.fetch(args[0]).catch(() => null));
      if (!targetUser) {
        return message.reply(
          `${emojis.error} ${t("moderation.warns_user_not_found", lang)}`
        );
      }
      try {
        const warns = await Warn.find({
          guildId: message.guild.id,
          userId: targetUser.id,
        }).sort({ date: -1 });
        if (warns.length === 0) {
          return message.reply(
            `${emojis.success} ${t("moderation.warns_none", lang, { user: `<@${targetUser.id}>` })}`
          );
        }
        const embed = new EmbedBuilder()
          .setColor("Orange")
          .setAuthor({
            name: t("moderation.warns_title", lang, { user: targetUser.username, count: warns.length }),
            iconURL: targetUser.displayAvatarURL(),
          })
          .setTimestamp();
        const MAX_DISPLAY = 10;
        const displayWarns = warns.slice(0, MAX_DISPLAY);
        const description = displayWarns
          .map((w, i) => {
            return `**${i + 1}.** ID: \`${w.warnId}\` | Mod: <@${w.moderatorId
              }>\nReason: ${w.reason}\nDate: <t:${Math.floor(
                w.date.getTime() / 1000
              )}:d>`;
          })
          .join("\n\n");
        embed.setDescription(description);
        if (warns.length > MAX_DISPLAY) {
          embed.setFooter({
            text: `And ${warns.length - MAX_DISPLAY} more warnings...`,
          });
        }
        return message.reply({ embeds: [embed] });
      } catch (error) {
        console.error("Error fetching warnings:", error);
        return message.reply(
          `${emojis.error} An error occurred while fetching warnings.`
        );
      }
    }
    try {
      const allWarns = await Warn.find({ guildId: message.guild.id });
      if (allWarns.length === 0) {
        return message.reply(
          `${emojis.success} There are no warnings in this server.`
        );
      }
      const userWarnCounts = {};
      allWarns.forEach((w) => {
        userWarnCounts[w.userId] = (userWarnCounts[w.userId] || 0) + 1;
      });
      const sortedUsers = Object.entries(userWarnCounts)
        .sort(([, countA], [, countB]) => countB - countA)
        .slice(0, 15); 
      const embed = new EmbedBuilder()
        .setColor("Red")
        .setTitle(`${emojis.warn || `${emojis.warning}`} Server Valid Warnings List`)
        .setFooter({ text: `Total Warnings: ${allWarns.length}` })
        .setTimestamp();
      const description = sortedUsers
        .map(([userId, count], index) => {
          return `**${index + 1}.** <@${userId}> : **${count}** warnings`;
        })
        .join("\n");
      embed.setDescription(description);
      return message.reply({ embeds: [embed] });
    } catch (error) {
      console.error("Error fetching server warnings:", error);
      return message.reply(
        `${emojis.error} An error occurred while fetching server warnings.`
      );
    }
  },
};
