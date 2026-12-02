const { EmbedBuilder } = require("discord.js");
const { getUserRank } = require('../../../systems/core/statsSystem');
const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "points",
  description: "Display your points or another user's points",
  aliases: ["نقاط", "point"],
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    let target = message.author;
    if (message.mentions.users.size > 0) {
      target = message.mentions.users.first();
    } else if (args[0]) {
      try {
        const fetched = await message.client.users.fetch(args[0]);
        if (fetched) target = fetched;
      } catch (e) {}
    }
    if (target.bot) return;
    const stats = await UserStats.findOne({
      userId: target.id,
      guildId: message.guild.id,
    });
    const count = await UserStats.countDocuments({
      guildId: message.guild.id,
      points: { $gt: stats ? stats.points : 0 },
    });
    const rank = count + 1;
    const points = stats ? stats.points || 0 : 0;
    const embed = new EmbedBuilder()
      .setColor(message.client.color || "Blue")
      .setTitle(`${emojis.score || "🏆"} ${t("staff.points_title", lang)}`)
      .setThumbnail(target.displayAvatarURL({ dynamic: true }))
      .setDescription(
        t("staff.points_desc", lang, { user: target.toString(), points, rank })
      )
      .setTimestamp()
      .setFooter({
        text: message.guild.name,
        iconURL: message.guild.iconURL({ dynamic: true }),
      });
    message.reply({ embeds: [embed] });
  },
};
