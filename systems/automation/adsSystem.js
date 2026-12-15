const {
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} = require("discord.js");
const emojis = require('../../data/emojis');
const Counter = require('../../models/guild/Counter');
const path = require("path");
const fs = require("fs");
const configProvider = require('../core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');

async function nextAdsTicket() {
  return await Counter.getNextSequence("ads");
}

function timeAgo(timestamp) {
  const unixTimestamp = Math.floor(timestamp / 1000);
  return `<t:${unixTimestamp}:R>`;
}

async function createAdsTicket({ guild, user }) {
  const existingTickets = await require('../../models/tickets/AdsTicket').find({
    userId: user.id,
    closed: false,
  });

  for (const ticket of existingTickets) {
    try {
      const channel = await guild.channels.fetch(ticket.channelId);
      if (channel) return "DUPLICATE";
    } catch (error) {
    }

    ticket.closed = true;
    await ticket.save();
  }

  const number = await nextAdsTicket();
  const rawCategoryId = configProvider.get("ADS_CATEGORY_ID");
  const categoryId = rawCategoryId ? String(Array.isArray(rawCategoryId) ? rawCategoryId[0] : rawCategoryId).trim() : null;

  const adsRoleRaw = configProvider.get("ADS_SUPPORT_ROLE_ID");
  let channel;
  try {
    const permissionOverwrites = [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel], type: 0 },
      {
        id: user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
        ],
        type: 1
      },
      {
        id: guild.client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.AttachFiles,
        ],
        type: 1
      },
    ];

    if (adsRoleRaw) {
      const roleId = String(Array.isArray(adsRoleRaw) ? adsRoleRaw[0] : adsRoleRaw).trim();
      if (/^\d{17,20}$/.test(roleId) && guild.roles.cache.has(roleId)) {
        permissionOverwrites.push({
          id: roleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageMessages,
          ],
          type: 0
        });
      }
    }

    const mgmtRoles = configProvider.getArray("ADS_MANAGEMENT_ROLE_ID");
    for (const rId of mgmtRoles) {
      const mgmtRoleId = String(rId).trim();
      if (/^\d{17,20}$/.test(mgmtRoleId) && guild.roles.cache.has(mgmtRoleId)) {
        permissionOverwrites.push({
          id: mgmtRoleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageMessages,
          ],
          type: 0
        });
      }
    }

    channel = await guild.channels.create({
      name: `ads-${number}`,
      type: ChannelType.GuildText,
      parent: categoryId,
      topic: `Ads Application Info: OwnerID:${user.id} | Type:Ads | Number:${number}`,
      permissionOverwrites: permissionOverwrites,
    });
  } catch (error) {
    console.error("[AdsSystem] Failed to create channel:", error);
    throw new Error(`Failed to create channel: ${error.message}`);
  }

  await require('../../models/tickets/AdsTicket').create({
    channelId: channel.id,
    number,
    userId: user.id,
    ticketType: "Ads",
    createdAt: new Date(),
    claimedBy: null,
    closed: false,
    addedUsers: [],
  });

  const extractedAdsRole = adsRoleRaw ? (Array.isArray(adsRoleRaw) ? adsRoleRaw[0] : adsRoleRaw) : null;
  const supportMentions = extractedAdsRole
    ? `<@&${String(extractedAdsRole).trim()}>`
    : "@Admin";

  const lang = getBotLang(configProvider);
  const createdAt = Date.now();

  const ticketDetailsText = t("tickets.ads_details", lang, {
    hello: emojis.hello,
    user,
    ticket: emojis.ticket,
    mentions: supportMentions,
    time: timeAgo(createdAt),
  });

  const closeButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:close")
      .setLabel(t("tickets.close_btn", lang))
      .setEmoji(emojis.closeAnimated || emojis.ticketClose)
      .setStyle(ButtonStyle.Danger)
  );

  const claimButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:claim_interaction")
      .setLabel(t("tickets.claim_btn", lang))
      .setEmoji(emojis.ticket)
      .setStyle(ButtonStyle.Success)
  );
  const { getAsset } = require("../../utils/core/assetHelper");
  let adsAsset = getAsset("a3lan");
  if (!adsAsset.exists) {
    adsAsset = getAsset("support");
  }

  const container = new ContainerBuilder();

  if (adsAsset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(adsAsset.attachmentUrl)
      .setDescription("ADS SUPPORT");
    const media = new MediaGalleryBuilder().addItems(mediaItem);
    container.addMediaGalleryComponents(media);
  }

  container
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(ticketDetailsText)
    )
    .addActionRowComponents(closeButton);

  await channel.send({
    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
    components: [container],
    files: adsAsset.exists ? [adsAsset.attachment] : [],
  });

  await channel.send({
    content: t("tickets.ads_welcome_msg", lang, { user, customer: emojis.customer, warn: emojis.warn }),
  });

  const lineAsset = getAsset("line");
  const lineFile = lineAsset?.attachment || lineAsset?.url;
  if (lineAsset?.exists && lineFile) {
    try {
      await channel.send({
        files: [lineFile],
      });
    } catch (err) {
      console.error("[AdsSystem] Error sending line separator:", err.message);
    }
  }

  const claimContainer = new ContainerBuilder().addActionRowComponents(
    claimButton
  );
  await channel.send({
    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
    components: [claimContainer],
  });

  return channel;
}

module.exports = {
  createAdsTicket,
};
