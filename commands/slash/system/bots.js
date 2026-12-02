const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { ComponentType } = require("discord.js");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true,
      });
    }
    await interaction.deferReply();
    if (interaction.guild.memberCount > interaction.guild.members.cache.size) {
      await interaction.guild.members.fetch().catch(() => { });
    }
    const bots = interaction.guild.members.cache.filter((member) => member.user.bot);
    if (bots.size === 0) {
      return interaction.editReply({
        content: `${emojis.error} ${t("admin.bots_none", lang)}`,
      });
    }
    const botList = Array.from(bots.values());
    const pages = [];
    let currentDescription = "";
    let pageNum = 1;
    botList.forEach((bot, index) => {
      const botInfo = `${index + 1}. ${bot.user} - \`${bot.user.id}\` - <t:${Math.floor(bot.joinedTimestamp / 1000)}:R>\n`;
      const newLength = currentDescription.length + botInfo.length;
      if (currentDescription.length > 0 && newLength > 2000) {
        pages.push({
          pageNum: pageNum,
          content: currentDescription.trim(),
        });
        currentDescription = botInfo;
        pageNum++;
      } else {
        currentDescription += botInfo;
      }
    });
    if (currentDescription.trim().length > 0) {
      pages.push({
        pageNum: pageNum,
        content: currentDescription.trim(),
      });
    }
    if (pages.length === 0) {
      return interaction.editReply({
        content: `${emojis.error} ${t("admin.bots_none_display", lang)}`,
      });
    }
    const buildBotsPanel = (pageIndex = 0) => {
      const selectedPage = pages[pageIndex];
      let textContent =
        `# ${emojis.bot} ${t("admin.bots_panel_title", lang, { count: bots.size })}\n\n` +
        `${t("admin.bots_panel_page", lang, { current: pageIndex + 1, total: pages.length })}\n\n` +
        selectedPage.content;
      textContent += `\n\n${t("admin.bots_requested_by", lang, { user: interaction.user.displayName })}`;
      const textDisplay = new TextDisplayBuilder().setContent(textContent);
      const buttonRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`bots_prev`)
          .setEmoji(emojis.previous)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(pageIndex === 0),
        new ButtonBuilder()
          .setCustomId(`bots_next`)
          .setEmoji(emojis.next)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(pageIndex === pages.length - 1)
      );
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(textDisplay);
      container.addActionRowComponents(buttonRow);
      return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      };
    };
    const payload = buildBotsPanel(0);
    const response = await interaction.editReply(payload);
    let currentPage = 0;
    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      filter: (i) => i.user.id === interaction.user.id,
      time: 5 * 60 * 1000, 
    });
    collector.on("collect", async (i) => {
      if (i.customId === "bots_prev") {
        currentPage = Math.max(0, currentPage - 1);
      } else if (i.customId === "bots_next") {
        currentPage = Math.min(pages.length - 1, currentPage + 1);
      }
      await i.update(buildBotsPanel(currentPage)).catch(() => {});
    });
    collector.on("end", async () => {
      await interaction.editReply({ components: [] }).catch(() => {});
    });
  } catch (error) {
    console.error("Error in bots slash command:", error);
    const errPayload = {
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      flags: MessageFlags.Ephemeral,
    };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content: errPayload.content, components: [] }).catch(() => {});
    } else {
      await interaction.reply(errPayload).catch(() => {});
    }
  }
}
const data = new SlashCommandBuilder()
  .setName("bots")
  .setDescription("عرض قائمة جميع البوتات في السيرفر");
module.exports = { slashExecute, data };
