const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("avatar")
    .setDescription("Get user avatar | عرض صورة العضو")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("العضو المراد عرض صورته")
        .setRequired(false)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const user = interaction.options.getUser("user") || interaction.user;
      const avatarUrl = user.displayAvatarURL({ size: 4096, dynamic: true });
      const embed = new EmbedBuilder()
        .setTitle(t("general.avatar_title", lang, { name: user.displayName }))
        .setImage(avatarUrl)
        .setColor("#2b2d31")
        .setFooter({
          text: t("general.requested_by", lang, { user: interaction.user.displayName }),
          iconURL: interaction.user.displayAvatarURL(),
        });
      await interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error("Error in avatar slash command:", error);
      await interaction.reply({
        content: `${emojis.error} ${t("general.avatar_error", lang)}`,
        ephemeral: true,
      });
    }
  },
};
