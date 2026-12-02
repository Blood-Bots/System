const configProvider = require('../../systems/core/configProvider');
const {
  ContainerBuilder,
  TextDisplayBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../data/emojis");

const { getAsset } = require("../../utils/core/assetHelper");
const { t, getBotLang } = require("../../utils/core/i18n");

function buildResponsibilitiesPanel() {
  const lang = getBotLang(configProvider);
  const serverName = lang === "en" ? (configProvider.get("SERVER_NAME_EN") || "Server") : (configProvider.get("SERVER_NAME_AR") || "السيرفر");
  const asset = getAsset("Responsibilities");

  const welcome = new TextDisplayBuilder().setContent(
    `# ${emojis.heart || "❤️"} ${t("ui.resp_title", lang, { serverName })}`
  );

  const link = new TextDisplayBuilder().setContent(
    `-# ~~                                                                                                                                                                                                                ~~`
  );

  const description = new TextDisplayBuilder().setContent(
    `${emojis.pin || "📌"} ${t("ui.resp_desc", lang)}`
  );

  const openButton = new ButtonBuilder()
    .setCustomId("responsibilities:open")
    .setLabel(t("ui.resp_btn", lang))
    .setEmoji(emojis.ticket || "🎫")
    .setStyle(ButtonStyle.Secondary);

  const buttonRow = new ActionRowBuilder().addComponents(openButton);

  const components = [];
  if (asset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(asset.attachmentUrl)
      .setDescription("Responsibilities");
    const media = new MediaGalleryBuilder().addItems(mediaItem);
    components.push(media);
  }
  components.push(welcome, link, description, buttonRow);

  return new ContainerBuilder({
    components,
  });
}

module.exports = { buildResponsibilitiesPanel };
