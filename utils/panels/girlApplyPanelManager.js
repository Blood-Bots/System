const { MessageFlags } = require("discord.js");
const { buildGirlApplyPanel } = require('../../ui/containers/girlApplyPanel');
const path = require("path");
const fs = require("fs");
const configProvider = require('../../systems/core/configProvider');

async function initializeGirlApplyPanel(client, oldChannelId = null) {
    try {
        const GIRLS_APPLY_PANEL_CHANNEL_ID = configProvider.get("GIRLS_APPLY_PANEL_CHANNEL_ID");
        if (!GIRLS_APPLY_PANEL_CHANNEL_ID) return;

        if (oldChannelId && oldChannelId !== GIRLS_APPLY_PANEL_CHANNEL_ID) {
            try {
                const oldChannel = await client.channels.fetch(oldChannelId);
                const oldMessages = await oldChannel.messages.fetch({ limit: 50 });
                const oldPanelMsg = oldMessages.find(m => m.author.id === client.user.id && (m.flags.has(MessageFlags.IsComponentsV2) || m.components.length > 0));
                if (oldPanelMsg) await oldPanelMsg.delete().catch(() => null);
            } catch (e) {}
        }

        const channel = await client.channels.fetch(GIRLS_APPLY_PANEL_CHANNEL_ID);
        const messages = await channel.messages.fetch({ limit: 50 });

        const existing = messages.find(
            (m) =>
                m.author.id === client.user.id &&
                (m.flags.has(MessageFlags.IsComponentsV2) || m.components.length > 0)
        );

        const { getAsset } = require('../core/assetHelper');
        const panel = buildGirlApplyPanel();
        let asset = getAsset("adara-g");
        if (!asset.exists) {
            asset = getAsset("adara");
        }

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
        logger.success("PANELS", "Girls Apply Panel is ready");
        return true;
    } catch (err) {
        const logger = require('../core/logger');
        if (err.code === 10003 || err.message?.includes("Unknown Channel")) {
            logger.warn("PANELS", "Girls Apply Panel channel not found. Please verify the Channel ID in your dashboard or settings.");
        } else {
            logger.error("PANELS", "Error initializing Girls Apply Panel", err);
        }
        return false;
    }
}

module.exports = { initializeGirlApplyPanel };
