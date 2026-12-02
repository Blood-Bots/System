const { EmbedBuilder } = require("discord.js");
const { getTopPoints } = require('../../../systems/core/statsSystem');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "top-points",
  description: "Display top 10 users with points",
  aliases: ["توب-نقاط", "toppoints"],
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const topUsers = await getTopPoints(message.guild.id, 10);
    if (!topUsers || topUsers.length === 0) {
      return message.reply(
        `${emojis.error} ${t("staff.top_points_none", lang)}`
      );
    }
    const embed = new EmbedBuilder()
      .setColor(message.client.color || "Gold")
      .setTitle(`${emojis.score || "🏆"} ${t("staff.top_points_title", lang)}`)
      .setThumbnail(message.guild.iconURL({ dynamic: true }))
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
    message.reply({ embeds: [embed] });
  },
};
