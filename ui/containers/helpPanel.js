const configProvider = require('../../systems/core/configProvider');
const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  parseEmoji,
} = require("discord.js");
const emojis = require("../../data/emojis");
const { t, getBotLang } = require("../../utils/core/i18n");

const MAX_PAGE_CHARS = 1800;
const MAX_CMDS_PER_PAGE = 12;

function paginateCommands(commands, lang) {
  if (!Array.isArray(commands) || commands.length === 0) return [];
  const pages = [];
  let current = [];
  let currentLen = 0;

  for (const c of commands) {
    const entry = `> ${emojis.dot || "🔹"} **${c.name}**\n> ${emojis.sparkle || "✨"} ${c.description || t("ui.help_no_desc", lang)}`;
    const addedLen = entry.length + (current.length > 0 ? 2 : 0);

    if (current.length > 0 && (currentLen + addedLen > MAX_PAGE_CHARS || current.length >= MAX_CMDS_PER_PAGE)) {
      pages.push(current.join("\n\n"));
      current = [entry];
      currentLen = entry.length;
    } else {
      current.push(entry);
      currentLen += addedLen;
    }
  }
  if (current.length > 0) pages.push(current.join("\n\n"));
  return pages;
}

function buildHelpPanel(categories, selectedCategory = null, context = {}) {
  const { user, client, page = 0 } = context;
  const lang = getBotLang(configProvider);
  const serverName = lang === "en" ? (configProvider.get("SERVER_NAME_EN") || "Blood") : (configProvider.get("SERVER_NAME_AR") || configProvider.get("SERVER_NAME_EN") || "Blood");

  let textContent = "";
  let totalPages = 1;
  let currentPage = 0;

  if (selectedCategory) {
    const header = `# ${selectedCategory.emoji || ""} ${selectedCategory.label}\n\n`;
    if (Array.isArray(selectedCategory.commands)) {
      const pages = paginateCommands(selectedCategory.commands, lang);
      totalPages = Math.max(1, pages.length);
      currentPage = Math.max(0, Math.min(page, totalPages - 1));
      const body = pages[currentPage] || t("ui.help_no_cmds", lang);
      const pageInfo = totalPages > 1 ? `**${t("ui.help_page_info", lang, { current: currentPage + 1, total: totalPages })}** • ` : "";
      textContent = `${header}${body}\n\n${pageInfo}**${t("ui.help_total_cmds", lang)}** ${selectedCategory.commands.length} • **${t("ui.help_requested_by", lang, { user: user?.displayName || "User" })}**`;
    } else {
      textContent = `${header}${selectedCategory.commands}\n\n**${t("ui.help_requested_by", lang, { user: user?.displayName || "User" })}**`;
    }
  } else {
    textContent =
      `# ${emojis.hello || "👋"} ${t("ui.help_greeting", lang, { user: user ? user.toString() : "User" })}\n\n` +
      `> ${t("ui.help_intro_1", lang, { bot: client ? client.user.toString() : "**System Bot**" })}\n` +
      `> ${t("ui.help_intro_2", lang, { serverName })}\n\n` +
      `**${emojis.info || "👇"} ${t("ui.help_select_prompt", lang)}** ${emojis.country || ""}`;
  }

  if (!textContent || textContent.trim().length === 0) {
    textContent = "No content available.";
  } else if (textContent.length > 3900) {
    textContent = textContent.slice(0, 3897) + "...";
  }

  const textDisplay = new TextDisplayBuilder().setContent(textContent);
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("help_category_select")
    .setPlaceholder(t("ui.help_select_placeholder", lang))
    .addOptions(
      categories.map((cat) => {
        const option = {
          label: cat.label || "Category",
          value: cat.id || "cat_id",
          default: selectedCategory?.id === cat.id,
          description: cat.description ? (cat.description.length > 100 ? cat.description.slice(0, 97) + "..." : cat.description) : undefined,
        };
        if (cat.emoji) {
          const parsed = typeof cat.emoji === 'string' ? parseEmoji(cat.emoji) : cat.emoji;
          if (parsed && (parsed.id || parsed.name)) {
            option.emoji = parsed;
          }
        }
        return option;
      })
    );

  const selectRow = new ActionRowBuilder().addComponents(selectMenu);
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(textDisplay);
  container.addActionRowComponents(selectRow);

  const openSourceBtn = new ButtonBuilder()
    .setLabel(t('ui_utils.help_open_source', getBotLang(_cpI18n)))
    .setStyle(ButtonStyle.Link)
    .setURL("https://github.com/Blood-Bots/System");

  if (selectedCategory && totalPages > 1) {
    const navRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("help_page_prev")
        .setLabel(t('ui_utils.help_prev', getBotLang(_cpI18n)))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(currentPage <= 0),
      new ButtonBuilder()
        .setCustomId("help_page_next")
        .setLabel(t('ui_utils.help_next', getBotLang(_cpI18n)))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(currentPage >= totalPages - 1),
      openSourceBtn
    );
    container.addActionRowComponents(navRow);
  } else {
    container.addActionRowComponents(new ActionRowBuilder().addComponents(openSourceBtn));
  }

  const payload = {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  };

  return payload;
}

module.exports = {
  buildHelpPanel,
};
