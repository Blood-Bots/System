const {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
} = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("warns")
    .setDescription("View warnings for a user")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("The user to check")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    const targetUser = interaction.options.getUser("user");
    try {
      const warns = await Warn.find({
        guildId: interaction.guild.id,
        userId: targetUser.id,
      })
        .sort({ date: -1 })
        .limit(11); 
      if (warns.length === 0) {
        return interaction.editReply(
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
          text: `Showing latest 10 warnings.`,
        });
      }
      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error("Error fetching warnings:", error);
      await interaction.editReply(
        `${emojis.error} An error occurred while fetching warnings.`
      );
    }
  },
};
