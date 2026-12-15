const fs = require("fs");
const path = require("path");
const {
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryItemBuilder,
  MediaGalleryBuilder,
  TextDisplayBuilder,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
} = require("discord.js");
const emojis = require('../../../data/emojis');
const configProvider = require('../../core/configProvider');
const logger = require('../../../utils/core/logger');
const Ticket = require('../../../models/tickets/Ticket');

const { nextTicket, getTicketTypeEmoji, timeAgo } = require('./ticketUtils');
const { t, getBotLang } = require('../../../utils/core/i18n');

async function createTicket({ guild, user, ticketType = "help" }) {
  const existingTickets = await Ticket.find({
    userId: user.id,
    closed: false,
  });

  for (const ticket of existingTickets) {
    try {
      const channel = await guild.channels.fetch(ticket.channelId);
      if (channel) {
        return "DUPLICATE";
      }
    } catch (error) {
      logger.info("TICKETS", `Channel ${ticket.channelId} not found, closing in DB.`);
    }

    ticket.closed = true;
    await ticket.save();
  }

  const number = await nextTicket();
  const ticketTypeLower = ticketType.toLowerCase();

  const permissionOverwrites = [
    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: guild.client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ManageChannels,
      ],
    },
    {
      id: user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    },
  ];

  const roleIds = configProvider.getArray("SUPPORT_ROLES");
  if (roleIds && roleIds.length > 0) {
    permissionOverwrites.push(
      ...roleIds.map((id) => ({
        id: id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
        ],
      }))
    );
  }

  const mgmtRoles = configProvider.getArray("TICKET_MANAGEMENT_ROLE_ID");
  for (const rId of mgmtRoles) {
    const mgmtRoleId = String(rId).trim();
    if (/^\d{17,20}$/.test(mgmtRoleId)) {
      permissionOverwrites.push({
        id: mgmtRoleId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
        ],
      });
    }
  }

  const validPermissionOverwrites = permissionOverwrites
    .filter((ow) => ow && ow.id)
    .map((ow) => {
      const id = String(ow.id).trim();
      if (!/^\d{17,20}$/.test(id)) return null;

      if (
        id !== guild.id &&
        id !== guild.client.user.id &&
        id !== user.id &&
        !guild.roles.cache.has(id) &&
        !guild.members.cache.has(id)
      ) {
        return null;
      }

      let type = ow.type;
      if (type === undefined) {
        if (id === guild.id) type = 0;
        else if (id === user.id || id === guild.client.user.id) type = 1;
        else type = 0;
      }

      return {
        id,
        allow: ow.allow,
        deny: ow.deny,
        type,
      };
    })
    .filter(Boolean);

  let parentId = configProvider.get("CATEGORY_ID");
  if (Array.isArray(parentId)) parentId = parentId[0];
  if (parentId) {
    parentId = String(parentId).trim();
    try {
      const category = await guild.channels.fetch(parentId).catch(() => null);
      if (!category || category.type !== ChannelType.GuildCategory) {
        parentId = null;
      }
    } catch (err) {
      parentId = null;
    }
  }

  const channel = await guild.channels.create({
    name: `ticket-${number}`,
    type: ChannelType.GuildText,
    parent: parentId,
    topic: `Ticket Info: OwnerID:${user.id} | Type:${ticketType} | Number:${number}`,
    permissionOverwrites: validPermissionOverwrites,
  });

  await Ticket.create({
    channelId: channel.id,
    number,
    userId: user.id,
    ticketType,
    createdAt: Date.now(),
    claimedBy: null,
    closed: false,
    addedUsers: [],
  });

  const supportRolesRaw = configProvider.getArray("SUPPORT_ROLES");
  const supportMentions = supportRolesRaw && supportRolesRaw.length > 0
    ? supportRolesRaw.map((id) => `<@&${String(id).trim()}>`).join(", ")
    : "@Founder, @Owner";

  const createdAt = Date.now();
  const ticketTypeEmoji = getTicketTypeEmoji(ticketType);

  const lang = getBotLang(configProvider);
  let finalMentions = supportMentions;

  const ticketDetailsText = t("tickets.creator_details", lang, {
    hello: emojis.hello,
    user,
    ticket: emojis.ticket,
    mentions: finalMentions,
    time: timeAgo(createdAt),
  });

  const menuResponses = require('../../../data/ticketMenuResponses');
  const selectMenuOptions = menuResponses.map((option) => ({
    label: option.label,
    value: option.value,
    emoji: option.emoji || undefined,
  }));

  const selectMenu = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("ticket:actions")
      .setPlaceholder(t("tickets.select_placeholder", lang))
      .addOptions(selectMenuOptions)
  );

  const claimButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:claim_interaction")
      .setLabel(t("tickets.claim_btn", lang))
      .setEmoji(emojis.ticketClaim)
      .setStyle(ButtonStyle.Success)
  );

  const closeButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:close")
      .setLabel(t("tickets.close_btn", lang))
      .setEmoji(emojis.closeAnimated)
      .setStyle(ButtonStyle.Danger)
  );

  const { getAsset } = require("../../../utils/core/assetHelper");
  const supportAsset = getAsset("support");
  const container = new ContainerBuilder();

  if (supportAsset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(supportAsset.attachmentUrl)
      .setDescription("SUPPORT");
    const media = new MediaGalleryBuilder().addItems(mediaItem);
    container.addMediaGalleryComponents(media);
  }

  container
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(ticketDetailsText)
    )
    .addActionRowComponents(selectMenu)
    .addActionRowComponents(closeButton);

  await channel.send({
    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
    components: [container],
    files: supportAsset.exists ? [supportAsset.attachment] : [],
  });

  const serverName = lang === "en"
    ? (configProvider.get("SERVER_NAME_EN") || "Blood")
    : (configProvider.get("SERVER_NAME_AR") || "بلود");
  await channel.send({
    content: t("tickets.creator_welcome", lang, {
      user,
      customer: emojis.customer,
      serverName,
      warn: emojis.warn,
    }),
  });

  const lineAsset = getAsset("line");
  const lineFile = lineAsset?.attachment || lineAsset?.url;
  if (lineAsset?.exists && lineFile) {
    try {
      await channel.send({
        files: [lineFile],
      });
    } catch (err) {
      console.error("[TicketCreator] Failed to send line asset:", err.message);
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
  createTicket
};
