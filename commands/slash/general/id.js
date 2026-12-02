const {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
} = require("discord.js");
const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const { getUserRank } = require('../../../systems/core/statsSystem');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("id")
    .setDescription("Check user statistics")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("The user to check")
        .setRequired(false)
    ),
  async execute(interaction) {
    await interaction.deferReply();
    const targetUser = interaction.options.getUser("user") || interaction.user;
    let targetMember;
    try {
      if (interaction.options.getUser("user")) {
        targetMember = await interaction.guild.members.fetch(targetUser.id);
      } else {
        targetMember = interaction.member;
      }
    } catch (e) {
      targetMember = { displayName: targetUser.username, user: targetUser };
    }
    const userId = targetUser.id;
    const guildId = interaction.guild.id;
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
      const buffer = await generateIdCard(
        targetMember,
        interaction.guild,
        stats
      );
      await interaction.editReply({
        files: [
          {
            attachment: buffer,
            name: "id-card.png",
          },
        ],
      });
    } catch (error) {
      console.error("Error in id command:", error);
      await interaction.editReply(`${emojis.error} ${t("admin.cmd_error", getBotLang(configProvider))}`);
    }
  },
};
