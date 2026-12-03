const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  TextDisplayBuilder,
} = require("discord.js");
const path = require("path");
const fs = require("fs");
const configProvider = require('../../systems/core/configProvider');
const emojis = require('../../data/emojis');
const logger = require('../core/logger');
const { t, getBotLang } = require('../core/i18n');

async function initializeAdsPanel(client, oldChannelId = null) {
  const panelChannelId = configProvider.get("ADS_PANEL_CHANNEL_ID");
  if (!panelChannelId) {
    logger.info("PANELS", "ADS_PANEL_CHANNEL_ID not set.");
    return;
  }

  if (oldChannelId && oldChannelId !== panelChannelId) {
    try {
      const oldChannel = await client.channels.fetch(oldChannelId);
      const oldMessages = await oldChannel.messages.fetch({ limit: 50 });
      const oldPanelMsg = oldMessages.find(m => m.author.id === client.user.id && m.flags.has(MessageFlags.IsComponentsV2));
      if (oldPanelMsg) await oldPanelMsg.delete().catch(() => null);
    } catch (e) {}
  }

  try {
    const channel = await client.channels
      .fetch(panelChannelId)
      .catch(() => null);
    if (!channel || !channel.isTextBased()) {
      logger.error("PANELS", "Invalid panel channel for Ads.");
      return;
    }

    const messages = await channel.messages
      .fetch({ limit: 20 })
      .catch(() => null);

    let existingPanel = null;
    if (messages) {
      existingPanel = messages.find(
        (m) =>
          m.author.id === client.user.id &&
          m.flags.has(MessageFlags.IsComponentsV2)
      );
    }



    const lang = getBotLang(configProvider);
    const { getAsset } = require('../core/assetHelper');
    const asset = getAsset("a3lan");

    const button = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("ads:create")
        .setLabel(t("ui.ads_request_btn", lang))
        .setEmoji(emojis.adsRequest)
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("ads:prices")
        .setLabel(t("ui.ads_prices_btn", lang))
        .setEmoji(emojis.coins || "💰")
        .setStyle(ButtonStyle.Secondary)
    );

    const welcome = new TextDisplayBuilder().setContent(
      `# ${emojis.heart || "❤️"} ${t("ui.ads_welcome", lang)}`
    );

    const link = new TextDisplayBuilder().setContent(
      `-# ~~                                                                                                                                                                                                                      ~~`
    );

    const description = new TextDisplayBuilder().setContent(
      `${emojis.pin} ${t("ui.ads_desc", lang)}`
    );

    const container = new ContainerBuilder();

    if (asset.exists) {
      const mediaItem = new MediaGalleryItemBuilder()
        .setURL(asset.attachmentUrl)
        .setDescription("Advertisement Panel");
      const media = new MediaGalleryBuilder().addItems(mediaItem);
      container.addMediaGalleryComponents(media);
    }

    container
      .addTextDisplayComponents(welcome, link, description)
      .addActionRowComponents(button);

    const payload = {
      flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
      components: [container],
      files: asset.exists && asset.attachment ? [asset.attachment] : [],
      attachments: [],
    };

    if (existingPanel) {
      await existingPanel.edit(payload);
    } else {
      await channel.send(payload);
    }

    logger.success("PANELS", "Ads Panel is ready");
    return true;
  } catch (error) {
    logger.error("PANELS", "Error initializing Ads Panel", error);
    return false;
  }
}

module.exports = { initializeAdsPanel };
