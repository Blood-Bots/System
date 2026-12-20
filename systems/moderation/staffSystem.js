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
const configProvider = require('../core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');
const path = require("path");
const fs = require("fs");
const StaffTicket = require('../../models/tickets/StaffTicket');

async function nextStaffTicket() {
  return await Counter.getNextSequence("staff");
}

function timeAgo(timestamp) {
  const unixTimestamp = Math.floor(timestamp / 1000);
  return `<t:${unixTimestamp}:R>`;
}

async function createStaffTicket({ guild, user }) {
  const existingTickets = await StaffTicket.find({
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

  const number = await nextStaffTicket();
  const rawCategoryId = configProvider.get("STAFF_CATEGORY_ID");
  const categoryId = rawCategoryId ? String(Array.isArray(rawCategoryId) ? rawCategoryId[0] : rawCategoryId).trim() : null;

  const staffRolesRaw = configProvider.get("STAFF_ROLES");
  let channel;
  try {
    const permissionOverwrites = [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
        ],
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
      },
    ];

    if (staffRolesRaw) {
      const roleIds = configProvider.getArray("STAFF_ROLES");
      for (const roleId of roleIds) {
        if (/^\d{17,20}$/.test(roleId)) {
          permissionOverwrites.push({
            id: roleId,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
              PermissionFlagsBits.ManageMessages,
            ],
          });
        }
      }
    }

    const mgmtRoles = configProvider.getArray("STAFF_MANAGEMENT_ROLE_ID");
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
          return null; // ID does not exist in the server as a role or member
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

    channel = await guild.channels.create({
      name: `staff-${number}`,
      type: ChannelType.GuildText,
      parent: categoryId,
      topic: `Staff Ticket Info: OwnerID:${user.id} | Type:Staff | Number:${number}`,
      permissionOverwrites: validPermissionOverwrites,
    });
  } catch (error) {
    console.error("[StaffSystem] Failed to create channel:", error);
    throw new Error(`Failed to create channel: ${error.message}`);
  }

  await StaffTicket.create({
    channelId: channel.id,
    number,
    userId: user.id,
    ticketType: "Staff",
    createdAt: new Date(),
    claimedBy: null,
    closed: false,
    addedUsers: [],
  });

  const supportMentions = staffRolesRaw
    ? configProvider.getArray("STAFF_ROLES")
      .map((id) => `<@&${id}>`)
      .join(" ")
    : "@Admin";

  const lang = getBotLang(configProvider);
  const createdAt = Date.now();

  const ticketDetailsText = t("tickets.staff_details", lang, {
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
      .setEmoji(emojis.closeAnimated)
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
  let staffAsset = getAsset("staff");
  if (!staffAsset.exists) {
    staffAsset = getAsset("support");
  }

  const container = new ContainerBuilder();

  if (staffAsset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(staffAsset.attachmentUrl)
      .setDescription("STAFF SUPPORT");
    const media = new MediaGalleryBuilder().addItems(mediaItem);
    container.addMediaGalleryComponents(media);
  }

  container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(ticketDetailsText)
    )
    .addActionRowComponents(closeButton);

  await channel.send({
    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
    components: [container],
    files: staffAsset.exists ? [staffAsset.attachment] : [],
  });

  await channel.send({
    content: t("tickets.staff_welcome_msg", lang, { user, customer: emojis.customer || emojis.user, warn: emojis.warn }),
  });

  const lineAsset = getAsset("line");
  const lineFile = lineAsset?.attachment || lineAsset?.url;
  if (lineAsset?.exists && lineFile) {
    try {
      await channel.send({
        files: [lineFile],
      });
    } catch (err) {
      console.error("[StaffSystem] Error sending line separator:", err.message);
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
  createStaffTicket,
};
