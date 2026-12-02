const configProvider = require('../../systems/core/configProvider');
const {
  ContainerBuilder,
  TextDisplayBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  StringSelectMenuBuilder,
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../data/emojis");

const { getAsset } = require("../../utils/core/assetHelper");
const { t, getBotLang } = require("../../utils/core/i18n");

function buildApplyPanel() {
  const lang = getBotLang(configProvider);
  const serverName = lang === "en" ? (configProvider.get("SERVER_NAME_EN") || "Server") : (configProvider.get("SERVER_NAME_AR") || "السيرفر");
  const asset = getAsset("adara");

  const welcome = new TextDisplayBuilder().setContent(
    `# ${emojis.heart || "❤️"} ${t("ui.apply_title", lang)}`
  );

  const link = new TextDisplayBuilder().setContent(
    `-# ~~                                                                                                                                                                                                                ~~`
  );

  const description = new TextDisplayBuilder().setContent(
    `${emojis.pin || "📌"} ${t("ui.apply_desc", lang)}`
  );

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("apply:select")
    .setPlaceholder(t("ui.apply_placeholder", lang))
    .addOptions([
      {
        label: t("ui.apply_admin_label", lang),
        value: "apply_admin",
        description: t("ui.apply_admin_desc", lang, { serverName }),
        emoji: emojis.supportAdmin || "🛡️",
      },
      {
        label: t("ui.apply_transfer_label", lang),
        value: "transfer",
        description: t("ui.apply_transfer_desc", lang),
        emoji: emojis.supportTransfer || "🔄",
      },
    ]);

  const selectRow = new ActionRowBuilder().addComponents(selectMenu);

  const components = [];
  if (asset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(asset.attachmentUrl)
      .setDescription("ADMIN APPLY");
    const media = new MediaGalleryBuilder().addItems(mediaItem);
    components.push(media);
  }
  components.push(welcome, link, description, selectRow);

  return new ContainerBuilder({
    components,
  });
}

module.exports = { buildApplyPanel };
