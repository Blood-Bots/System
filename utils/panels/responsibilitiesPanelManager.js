const { MessageFlags } = require("discord.js");
const { buildResponsibilitiesPanel } = require('../../ui/containers/responsibilitiesPanel');
const path = require("path");
const fs = require("fs");
const configProvider = require('../../systems/core/configProvider');

async function initializeResponsibilitiesPanel(client, oldChannelId = null) {
  try {
    const RESPONSIBILITIES_PANEL_CHANNEL_ID = configProvider.get("RESPONSIBILITIES_PANEL_CHANNEL_ID");
    if (!RESPONSIBILITIES_PANEL_CHANNEL_ID) return;

    if (oldChannelId && oldChannelId !== RESPONSIBILITIES_PANEL_CHANNEL_ID) {
      try {
        const oldChannel = await client.channels.fetch(oldChannelId);
        const oldMessages = await oldChannel.messages.fetch({ limit: 50 });
        const oldPanelMsg = oldMessages.find(m => m.author.id === client.user.id && m.flags.has(MessageFlags.IsComponentsV2));
        if (oldPanelMsg) await oldPanelMsg.delete().catch(() => null);
      } catch (e) {}
    }

    const channel = await client.channels.fetch(RESPONSIBILITIES_PANEL_CHANNEL_ID);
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

    const { getAsset } = require('../core/assetHelper');
    const panel = buildResponsibilitiesPanel();
    const asset = getAsset("Responsibilities");

    const payload = {
      flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
      components: [panel],
      files: asset.exists && asset.attachment ? [asset.attachment] : [],
      attachments: [],
    };

    if (existingPanel) {
      await existingPanel.edit(payload);
    } else {
      await channel.send(payload);
    }

    const logger = require('../core/logger');
    logger.success("PANELS", "Responsibilities Panel is ready");
    return true;
  } catch (err) {
    const logger = require('../core/logger');
    logger.error("PANELS", "Error initializing Responsibilities Panel", err);
    return false;
  }
}

module.exports = { initializeResponsibilitiesPanel };
