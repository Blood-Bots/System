const configProvider = require('../../systems/core/configProvider');

const { MessageFlags } = require("discord.js");
const { buildTicketPanel } = require('../../ui/containers/ticketPanel');
const { attachV2Handler } = require('../../handlers/v2Handler');
const { createTicket } = require('../../systems/tickets/ticketSystem');
const path = require("path");
const fs = require("fs");
const emojis = require('../../data/emojis');

async function initializeTicketPanel(client, oldChannelId = null) {
  try {
    const PANEL_CHANNEL_ID = configProvider.get("PANEL_CHANNEL_ID");
    if (!PANEL_CHANNEL_ID) return;

    if (oldChannelId && oldChannelId !== PANEL_CHANNEL_ID) {
      try {
        const oldChannel = await client.channels.fetch(oldChannelId);
        const oldMessages = await oldChannel.messages.fetch({ limit: 50 });
        const oldPanelMsg = oldMessages.find(m => m.author.id === client.user.id && m.flags.has(MessageFlags.IsComponentsV2));
        if (oldPanelMsg) await oldPanelMsg.delete().catch(() => null);
      } catch (e) {
      }
    }

    const channel = await client.channels.fetch(PANEL_CHANNEL_ID);
    const messages = await channel.messages.fetch({ limit: 50 });

    const existing = messages.find(
      (m) =>
        m.author.id === client.user.id &&
        m.flags.has(MessageFlags.IsComponentsV2)
    );

    const { getAsset } = require('../core/assetHelper');
    const panel = buildTicketPanel();
    const asset = getAsset("support");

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
    logger.success("PANELS", "Ticket Panel is ready");
    return true;
  } catch (err) {
    const logger = require('../core/logger');
    logger.error("PANELS", "Error initializing Ticket Panel", err);
    return false;
  }
}

module.exports = { initializeTicketPanel };
