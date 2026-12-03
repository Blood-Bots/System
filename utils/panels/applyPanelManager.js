const configProvider = require('../../systems/core/configProvider');
const { MessageFlags, StringSelectMenuBuilder } = require("discord.js");
const { buildApplyPanel } = require('../../ui/containers/applyPanel');
const path = require("path");
const fs = require("fs");

async function initializeApplyPanel(client, oldChannelId = null) {
  try {
    const APPLY_PANEL_CHANNEL_ID = configProvider.get("APPLY_PANEL_CHANNEL_ID");
    if (!APPLY_PANEL_CHANNEL_ID) return;

    if (oldChannelId && oldChannelId !== APPLY_PANEL_CHANNEL_ID) {
      try {
        const oldChannel = await client.channels.fetch(oldChannelId);
        const oldMessages = await oldChannel.messages.fetch({ limit: 50 });
        const oldPanelMsg = oldMessages.find(m => m.author.id === client.user.id && (m.flags.has(MessageFlags.IsComponentsV2) || m.components.length > 0));
        if (oldPanelMsg) await oldPanelMsg.delete().catch(() => null);
      } catch (e) {}
    }

    const channel = await client.channels.fetch(APPLY_PANEL_CHANNEL_ID);
    const messages = await channel.messages.fetch({ limit: 50 });

    const existing = messages.find(
      (m) =>
        m.author.id === client.user.id &&
        (m.flags.has(MessageFlags.IsComponentsV2) || m.components.length > 0)
    );

    const { getAsset } = require('../core/assetHelper');
    const panel = buildApplyPanel();
    const asset = getAsset("adara");

    const payload = {
      flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
      components: [panel],
      files: asset.exists && asset.attachment ? [asset.attachment] : [],
      attachments: [],
    };

    const message = existing
      ? await existing.edit(payload)
      : await channel.send(payload);

    const logger = require('../core/logger');
    logger.success("PANELS", "Admin Apply Panel is ready");
    return true;
  } catch (err) {
    const logger = require('../core/logger');
    logger.error("PANELS", "Error initializing Admin Apply Panel", err);
    return false;
  }
}

module.exports = { initializeApplyPanel };
