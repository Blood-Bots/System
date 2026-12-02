const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "box",
  description: "صندوق الهدايا (Giveaway Box)",
  async execute(client, message, args) {
    if (!message.member.permissions.has("Administrator")) return;
    const lang = getBotLang(configProvider);
    const prize = message.content.split(" ").slice(1).join(" ");
    if (!prize) {
      return message.reply(t("giveaway.box_no_prize", lang));
    }
    const embed = new EmbedBuilder()
      .setAuthor({
        name: prize,
        iconURL: message.guild.iconURL(),
      })
      .setDescription(
        `${emojis.host || "👑"} ${t("giveaway.box_hosted_by", lang, { user: `<@${message.author.id}>` })}`
      )
      .setFooter({
        text: message.author.username,
        iconURL: message.author.displayAvatarURL(),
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
    const msg = await message.channel.send({
      embeds: [embed],
      components: [row],
    });
    await message.delete();
    const collector = msg.createMessageComponentCollector({
      filter: (i) => i.customId === "box",
      max: 1,
    });
    let handled = false;
    collector.on("collect", async (interaction) => {
      if (handled) return;
      handled = true;
      const newEmbed = EmbedBuilder.from(embed).setDescription(
        `${emojis.host || "👑"} Hosted By <@${message.author.id}>\n${
          emojis.party || `${emojis.celebration}`
        } Winner: <@${interaction.user.id}>`
      );
      const disabledRow = new ActionRowBuilder().addComponents(
        ButtonBuilder.from(button).setLabel("1/1").setDisabled(true)
      );
      await interaction.update({
        embeds: [newEmbed],
        components: [disabledRow],
      });
      await msg.reply({
        content: `${emojis.party || `${emojis.celebration}`} Congratulations, <@${
          interaction.user.id
        }>! You won **${prize}**!`,
      });
    });
  },
};
