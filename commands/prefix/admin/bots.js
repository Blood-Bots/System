const {
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ComponentType,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "bots",
  description: "عرض قائمة البوتات في السيرفر",
  aliases: ["botlist"],
  execute: async (client, message, args) => {
    if (!hasCommandAccess(message.member, "bots")) {
      return;
    }
    const lang = getBotLang(configProvider);
    try {
      const loadingMsg = await message.reply({
        content: `${emojis.loading} ${t("admin.bots_loading", lang)}`,
      });
      if (message.guild.memberCount > message.guild.members.cache.size) {
        await message.guild.members.fetch().catch(() => { });
      }
      const bots = message.guild.members.cache.filter((m) => m.user.bot);
      if (bots.size === 0) {
        return await loadingMsg.edit(
          `${emojis.error} ${t("admin.bots_none", lang)}`
        );
      }
      await loadingMsg.edit({
        content: `${emojis.processing} ${t("admin.bots_processing", lang, { count: bots.size })}`,
      });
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
        return await loadingMsg.edit(
          `${emojis.error} ${t("admin.bots_none_display", lang)}`
        );
      }
      const buildBotsPanel = (pageIndex = 0) => {
        const selectedPage = pages[pageIndex];
        let textContent =
          `# ${emojis.bot} ${t("admin.bots_panel_title", lang, { count: bots.size })}\n\n` +
          `${t("admin.bots_panel_page", lang, { current: pageIndex + 1, total: pages.length })}\n\n` +
          selectedPage.content;
        textContent += `\n\n${t("admin.bots_requested_by", lang, { user: message.author.displayName })}`;
        const textDisplay = new TextDisplayBuilder().setContent(textContent);
        const buttonRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`bots_prefix_prev`)
            .setEmoji(emojis.previous)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(pageIndex === 0),
          new ButtonBuilder()
            .setCustomId(`bots_prefix_next`)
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
      await loadingMsg.edit({
        content: `${emojis.success} ${t("admin.bots_success", lang, { pages: pages.length })}`,
      });
      const payload = buildBotsPanel(0);
      const response = await message.channel.send(payload);
      let currentPage = 0;
      const collector = response.createMessageComponentCollector({
        componentType: ComponentType.Button,
        filter: (i) => i.user.id === message.author.id,
        time: 5 * 60 * 1000, 
      });
      collector.on("collect", async (i) => {
        if (i.customId === "bots_prefix_prev") {
          currentPage = Math.max(0, currentPage - 1);
        } else if (i.customId === "bots_prefix_next") {
          currentPage = Math.min(pages.length - 1, currentPage + 1);
        }
        await i.update(buildBotsPanel(currentPage)).catch(() => { });
      });
      collector.on("end", async () => {
        await response.edit({ components: [] }).catch(() => { });
      });
      setTimeout(() => {
        loadingMsg.delete().catch(() => { });
      }, 3000);
    } catch (error) {
      console.error("Error in bots command:", error);
      message.reply(`${emojis.error} ${t("admin.bots_error", lang)}`);
    }
  },
};
