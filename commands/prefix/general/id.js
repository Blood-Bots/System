const { EmbedBuilder } = require("discord.js");
const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const { getUserRank } = require('../../../systems/core/statsSystem');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  name: "id",
  description: "Check user statistics",
  aliases: ["stats", "stat"],
  execute: async (client, message, args) => {
    let targetMember = message.mentions.members.first();
    let targetUser;
    if (!targetMember) {
      if (args[0]) {
        try {
          targetMember = await message.guild.members.fetch(args[0]);
          targetUser = targetMember.user;
        } catch (e) {
          targetUser = await client.users.fetch(args[0]).catch(() => null);
        }
      } else if (message.reference) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          targetMember = await message.guild.members.fetch(repliedMsg.author.id).catch(() => null);
          targetUser = repliedMsg.author;
        } catch (e) {
          targetMember = message.member;
          targetUser = message.author;
        }
      } else {
        targetMember = message.member;
        targetUser = message.author;
      }
    } else {
      targetUser = targetMember.user;
    }
    if (!targetMember && targetUser) {
      targetMember = { displayName: targetUser.username, user: targetUser };
    }
    if (!targetUser) return message.reply(t("general.user_not_found", getBotLang(configProvider)));
    const userId = targetUser.id;
    const guildId = message.guild.id;
    try {
      const { generateIdCard } = require('../../../utils/features/idCardGenerator');
      const msgRank = await getUserRank(userId, guildId, "messages", "total");
      const voiceRank = await getUserRank(userId, guildId, "voice", "total");
      let stats = msgRank.stats || voiceRank.stats;
      if (!stats) {
        stats = {
          messages: { total: 0, daily: 0, weekly: 0 },
          voice: { total: 0, daily: 0, weekly: 0 },
        };
      }
      const buffer = await generateIdCard(targetMember, message.guild, stats);
      message.reply({
        files: [
          {
            attachment: buffer,
            name: "id-card.png",
          },
        ],
        allowedMentions: { repliedUser: false },
      });
    } catch (error) {
      console.error("Error in id prefix command:", error);
      message.reply(`${emojis.error} An error occurred.`);
    }
  },
};
