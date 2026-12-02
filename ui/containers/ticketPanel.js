const {
  ContainerBuilder,
  TextDisplayBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../data/emojis");

const { getAsset } = require("../../utils/core/assetHelper");
const configProvider = require("../../systems/core/configProvider");
const { t, getBotLang } = require("../../utils/core/i18n");

function buildTicketPanel() {
  const lang = getBotLang(configProvider);
  const asset = getAsset("support");

  const welcome = new TextDisplayBuilder().setContent(
    `# ${emojis.heart} ${t("ui.ticket_title", lang)}`
  );

  const link = new TextDisplayBuilder().setContent(
    `-# ~~                                                                                                                                                                                                                ~~`
  );

  const description = new TextDisplayBuilder().setContent(
    `${emojis.pin} ${t("ui.ticket_desc", lang)}`
  );

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("ticket:create")
    .setPlaceholder(t("ui.ticket_placeholder", lang))
    .addOptions([
      {
        label: t("ui.ticket_help_label", lang),
        value: "help",
        description: t("ui.ticket_help_desc", lang),
        emoji: emojis.ticketHelp || emojis.info,
      },
      {
        label: t("ui.ticket_prize_label", lang),
        value: "prize",
        description: t("ui.ticket_prize_desc", lang),
        emoji: emojis.ticketPrize || emojis.celebration,
      },
      {
        label: t("ui.ticket_complaint_label", lang),
        value: "complaint",
        description: t("ui.ticket_complaint_desc", lang),
        emoji: emojis.ticketComplaint || emojis.warn,
      },
    ]);

  const selectRow = new ActionRowBuilder().addComponents(selectMenu);

  const components = [];
  if (asset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(asset.attachmentUrl)
      .setDescription("SUPPORT");
    const media = new MediaGalleryBuilder().addItems(mediaItem);
    components.push(media);
  }
  components.push(welcome, link, description, selectRow);

  return new ContainerBuilder({
    components,
  });
}

module.exports = { buildTicketPanel };
