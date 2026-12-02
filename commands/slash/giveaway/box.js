const {
  SlashCommandBuilder,
  PermissionFlagsBits,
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
    .setName("box")
    .setDescription("صندوق الهدايا (Giveaway Box)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option.setName("prize").setDescription("الجائزة").setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const prize = interaction.options.getString("prize");
    const embed = new EmbedBuilder()
      .setAuthor({
        name: prize,
        iconURL: interaction.guild.iconURL(),
      })
      .setDescription(
        `${emojis.host || "👑"} ${t("giveaway.box_hosted_by", lang, { user: `<@${interaction.user.id}>` })}`
      )
      .setFooter({
        text: interaction.user.username,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setColor("#930c0c");
    const getEmojiId = (str) => {
      const match = str.match(/:(?:.+):(\d+)>/);
      return match ? match[1] : str;
    };
    const button = new ButtonBuilder()
      .setCustomId("box")
      .setLabel("0/1")
      .setEmoji(getEmojiId(emojis.party || `${emojis.celebration}`))
      .setStyle(ButtonStyle.Secondary);
    const row = new ActionRowBuilder().addComponents(button);
    await interaction.reply({
      embeds: [embed],
      components: [row],
    });
    const msg = await interaction.fetchReply();
    const collector = msg.createMessageComponentCollector({
      filter: (i) => i.customId === "box",
      max: 1,
    });
    let handled = false;
    collector.on("collect", async (i) => {
      if (handled) return;
      handled = true;
      const newEmbed = EmbedBuilder.from(embed).setDescription(
        `${emojis.host || "👑"} ${t("giveaway.box_hosted_by", lang, { user: `<@${interaction.user.id}>` })}\n${
          emojis.party || `${emojis.celebration}`
        } ${t("giveaway.box_winner", lang, { user: `<@${i.user.id}>` })}`
      );
      const disabledRow = new ActionRowBuilder().addComponents(
        ButtonBuilder.from(button).setLabel("1/1").setDisabled(true)
      );
      await i.update({
        embeds: [newEmbed],
        components: [disabledRow],
      });
      await interaction.followUp({
        content: `${emojis.party || `${emojis.celebration}`} ${t("giveaway.box_congrats", lang, { user: `<@${i.user.id}>`, prize })}`,
      });
    });
  },
};
