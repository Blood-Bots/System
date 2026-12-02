const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("points")
    .setDescription("Display your points or another user's points")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("The user to check points for")
        .setRequired(false)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const target = interaction.options.getUser("user") || interaction.user;
    if (target.bot) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.prison_bot", lang)}`,
        ephemeral: true,
      });
    }
    await interaction.deferReply();
    const stats = await UserStats.findOne({
      userId: target.id,
      guildId: interaction.guild.id,
    });
    const count = await UserStats.countDocuments({
      guildId: interaction.guild.id,
      points: { $gt: stats ? stats.points : 0 },
    });
    const rank = count + 1;
    const points = stats ? stats.points || 0 : 0;
    const embed = new EmbedBuilder()
      .setColor(interaction.client.color || "Blue")
      .setTitle(`${emojis.score || "🏆"} ${t("staff.points_title", lang)}`)
      .setThumbnail(target.displayAvatarURL({ dynamic: true }))
      .setDescription(
        t("staff.points_desc", lang, { user: target.toString(), points, rank })
      )
      .setTimestamp()
      .setFooter({
        text: interaction.guild.name,
        iconURL: interaction.guild.iconURL({ dynamic: true }),
      });
    await interaction.editReply({ embeds: [embed] });
  },
};
