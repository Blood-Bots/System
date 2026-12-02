const {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  AttachmentBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} = require("discord.js");
const { getTopUsers, getUserRank } = require('../../../systems/core/statsSystem');
const emojis = require("../../../data/emojis");
const { generateDailyMsgChart } = require('../../../utils/features/chartGenerator');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
function formatDuration(ms) {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0) parts.push(`${seconds}s`);
  return parts.length > 0 ? parts.join(" ") : "0s";
}
module.exports = {
  data: new SlashCommandBuilder()
    .setName("top")
    .setDescription("Display server leaderboard (text & voice)")
    .addStringOption((option) =>
      option
        .setName("period")
        .setDescription("Time period")
        .setRequired(false)
        .addChoices(
          { name: "All Time", value: "total" },
          { name: "This Month", value: "monthly" },
          { name: "This Week", value: "weekly" },
          { name: "Today", value: "daily" },
          { name: "Yesterday", value: "lastDaily" }
        )
    )
    .addStringOption((option) =>
      option
        .setName("category")
        .setDescription("Filter by category (Text or Voice)")
        .setRequired(false)
        .addChoices(
          { name: "Text", value: "messages" },
          { name: "Voice", value: "voice" }
        )
    ),
  async execute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    const period = interaction.options.getString("period") || "total";
    const filterType = interaction.options.getString("category") || "both";
    const guildId = configProvider.get('GUILD_ID');
    const guild = interaction.client.guilds.cache.get(guildId) || await interaction.client.guilds.fetch(guildId).catch(() => null);
    if (!guild) {
      await interaction.editReply(t("admin.cmd_error", lang));
      return;
    }
    let periodTitle = `(${t("general.top_all", lang)})`;
    if (period === "monthly") periodTitle = `(${t("general.top_month", lang)})`;
    if (period === "daily") periodTitle = `(${t("general.top_today", lang)})`;
    if (period === "weekly") periodTitle = `(${t("general.top_week", lang)})`;
    if (period === "lastDaily") periodTitle = `(${t("general.top_yesterday", lang)})`;
    const limit = filterType === "both" ? 5 : 10;
    try {
      let topMessages = [];
      let topVoice = [];
      let myMsgRank = { rank: 0, stats: null };
      let myVoiceRank = { rank: 0, stats: null };
      const promises = [];

      if (filterType === "both" || filterType === "messages") {
        promises.push(
          getTopUsers(guild.id, "messages", period, limit).then(res => topMessages = res)
        );
      }
      if (filterType === "both" || filterType === "voice") {
        promises.push(
          getTopUsers(guild.id, "voice", period, limit).then(res => topVoice = res)
        );
      }

      promises.push(
        getUserRank(interaction.user.id, guild.id, "messages", period).then(res => myMsgRank = res)
      );
      promises.push(
        getUserRank(interaction.user.id, guild.id, "voice", period).then(res => myVoiceRank = res)
      );

      await Promise.all(promises);
      const msgList =
        topMessages.length > 0
          ? topMessages
            .map((u, i) => {
              const isMe = u.userId === interaction.user.id;
              const icon = isMe
                ? emojis.userRank || "🔹"
                : emojis.topRank || "🔶";
              return `${icon} | #${i + 1} <@${u.userId
                }> - Messages: **${Number(u.messages[period] || 0).toLocaleString('en-US')}**`;
            })
            .join("\n\n")
          : "No data yet.";
      const voiceList =
        topVoice.length > 0
          ? topVoice
            .map((u, i) => {
              const isMe = u.userId === interaction.user.id;
              const icon = isMe
                ? emojis.userRank
                : emojis.topRank;
              return `${icon} | #${i + 1} <@${u.userId
                }> - Time: **${formatDuration(u.voice[period])}**`;
            })
            .join("\n\n")
          : "No data yet.";
      let myMsgLine = "";
      if (
        myMsgRank.stats &&
        !topMessages.some((u) => u.userId === interaction.user.id)
      ) {
        myMsgLine = `\n\n${emojis.userRank} | #${myMsgRank.rank} <@${interaction.user.id
          }> - Messages: **${Number(myMsgRank.stats.messages[
            period
          ] || 0).toLocaleString('en-US')}**`;
      }
      let myVoiceLine = "";
      if (
        myVoiceRank.stats &&
        !topVoice.some((u) => u.userId === interaction.user.id)
      ) {
        myVoiceLine = `\n\n${emojis.userRank} | #${myVoiceRank.rank
          } <@${interaction.user.id}> - Time: **${formatDuration(
            myVoiceRank.stats.voice[period]
          )}**`;
      }
      let content = `# ${emojis.stats} Server Leaderboard ${periodTitle}\n\n`;
      if (filterType === "both" || filterType === "messages") {
        content += `### ${emojis.topText} TOP TEXT\n${msgList}${myMsgLine}\n\n`;
      }
      if (filterType === "both" || filterType === "voice") {
        content += `### ${emojis.topVoice} TOP VOICE\n${voiceList}${myVoiceLine}\n`;
      }
      content += `\n**Requested By ${interaction.user.username}**`;
      const textDisplay = new TextDisplayBuilder().setContent(content);
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(textDisplay);

      const mentionedUsers = [
        ...topMessages.map((u) => u.userId),
        ...topVoice.map((u) => u.userId),
        interaction.user.id,
      ];
      const uniqueMentionedUsers = [...new Set(mentionedUsers)];
      const files = [];
      if (filterType === "both" || filterType === "messages") {
        try {
          const chartBuffer = await generateDailyMsgChart(guild.id);
          const chartAttachment = new AttachmentBuilder(chartBuffer, { name: "chart.png" });
          files.push(chartAttachment);

          const mediaItem = new MediaGalleryItemBuilder()
            .setURL("attachment://chart.png")
            .setDescription("Daily Messages Chart");
          const media = new MediaGalleryBuilder().addItems(mediaItem);
          container.addMediaGalleryComponents(media);
        } catch (chartError) {
          console.error("Failed to generate statistics chart:", chartError);
        }
      }
      await interaction.editReply({
        components: [container],
        files,
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: {
          parse: [],
        },
      });
    } catch (error) {
      console.error("Error in top slash command:", error);
      await interaction.editReply(
        `${emojis.error} An error occurred while fetching stats.`
      );
    }
  },
};
