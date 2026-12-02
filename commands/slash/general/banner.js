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
    .setName("banner")
    .setDescription("Get user banner | عرض بانر العضو")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("العضو المراد عرض بانره")
        .setRequired(false)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const targetUser =
        interaction.options.getUser("user") || interaction.user;
      const user = await interaction.client.users.fetch(targetUser.id, {
        force: true,
      });
      if (!user.banner) {
        return interaction.reply({
          content: `${emojis.error} ${t("general.banner_user_none", lang)}`,
          ephemeral: true,
        });
      }
      const bannerUrl = user.bannerURL({ size: 4096, dynamic: true });
      const embed = new EmbedBuilder()
        .setTitle(t("general.banner_title", lang, { name: user.displayName }))
        .setImage(bannerUrl)
        .setColor("#2b2d31")
        .setFooter({
          text: t("general.requested_by", lang, { user: interaction.user.displayName }),
          iconURL: interaction.user.displayAvatarURL(),
        });
      await interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error("Error in banner slash command:", error);
      await interaction.reply({
        content: `${emojis.error} ${t("general.banner_error", lang)}`,
        ephemeral: true,
      });
    }
  },
};
