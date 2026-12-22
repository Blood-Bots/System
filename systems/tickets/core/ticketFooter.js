const {
  ActionRowBuilder,
  ButtonBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
} = require("discord.js");
const { getAsset } = require("../../../utils/core/assetHelper");

/**
 * Sends the global line separator (if configured) and the claim button container
 * with automatic fallbacks for external asset URLs, Components V2, and custom emojis.
 */
async function sendTicketLineAndClaim(channel, claimButton, logTag = "Ticket") {
  if (!channel || !claimButton) return;

  // 1. Send line separator
  const lineAsset = getAsset("line");
  if (lineAsset?.exists) {
    try {
      if (lineAsset.isExternal && lineAsset.url) {
        const lineGallery = new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(lineAsset.url).setDescription("LINE")
        );
        const lineContainer = new ContainerBuilder().addMediaGalleryComponents(lineGallery);
        await channel
          .send({
            flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
            components: [lineContainer],
          })
          .catch(() => channel.send({ content: lineAsset.url }));
      } else if (lineAsset.attachment) {
        await channel.send({ files: [lineAsset.attachment] });
      } else if (lineAsset.url) {
        await channel.send({ content: lineAsset.url });
      }
    } catch (err) {
      console.error(`[${logTag}] Error sending line separator:`, err.message || err);
    }
  } else {
    console.warn(`[${logTag}] "line" asset not found in assets/ or ASSET_URLS`);
  }

  // 2. Send claim button with progressive fallbacks
  try {
    const claimContainer = new ContainerBuilder().addActionRowComponents(claimButton);
    await channel.send({
      flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
      components: [claimContainer],
    });
    return;
  } catch (err) {
    console.error(`[${logTag}] ComponentsV2 claim button failed, trying fallback:`, err.message || err);
  }

  try {
    await channel.send({ components: [claimButton] });
    return;
  } catch (err) {
    console.error(`[${logTag}] Standard claim button failed, trying safe emoji fallback:`, err.message || err);
  }

  try {
    const origBtn = claimButton.components?.[0];
    if (!origBtn) return;
    const data = origBtn.toJSON ? origBtn.toJSON() : origBtn.data;
    const safeBtn = ButtonBuilder.from({
      ...data,
      emoji: { name: "🎫" },
    });
    const safeRow = new ActionRowBuilder().addComponents(safeBtn);
    await channel.send({ components: [safeRow] });
  } catch (err) {
    console.error(`[${logTag}] All claim button fallbacks failed:`, err.message || err);
  }
}

module.exports = { sendTicketLineAndClaim };

