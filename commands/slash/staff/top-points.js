const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getTopPoints } = require('../../../systems/core/statsSystem');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("top-points")
    .setDescription("Display top 10 users with points"),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    const topUsers = await getTopPoints(interaction.guild.id, 10);
    if (!topUsers || topUsers.length === 0) {
      return interaction.editReply(
        `${emojis.error} ${t("staff.top_points_none", lang)}`
      );
    }
    const embed = new EmbedBuilder()
      .setColor(interaction.client.color || "Gold")
      .setTitle(`${emojis.score || "🏆"} ${t("staff.top_points_title", lang)}`)
      .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
      .setTimestamp();
    const description = topUsers
      .map((user, index) => {
        const medal =
          index === 0
            ? "🥇"
            : index === 1
            ? "🥈"
            : index === 2
            ? "🥉"
            : `#${index + 1}`;
        return `**${medal}** <@${user.userId}> : \`${user.points}\` ${t("staff.top_points_unit", lang)}`;
      })
      .join("\n");
    embed.setDescription(description);
    await interaction.editReply({ embeds: [embed] });
  },
};
