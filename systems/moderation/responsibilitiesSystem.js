const {
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  MessageFlags,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  TextDisplayBuilder,
} = require("discord.js");
const emojis = require('../../data/emojis');
const Counter = require('../../models/guild/Counter');
const ResponsibilitiesTicket = require('../../models/tickets/ResponsibilitiesTicket');
const configProvider = require('../core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');
const path = require("path");
const fs = require("fs");

async function nextResponsibilitiesTicket() {
  return await Counter.getNextSequence("responsibilities_ticket");
}

function timeAgo(timestamp) {
  const unixTimestamp = Math.floor(timestamp / 1000);
  return `<t:${unixTimestamp}:R>`;
}

async function createResponsibilitiesTicket({ guild, user }) {
  const existing = await ResponsibilitiesTicket.findOne({
    userId: user.id,
    closed: false,
  });

  if (existing) {
    try {
      const channel = await guild.channels.fetch(existing.channelId);
      if (channel) return "DUPLICATE";
    } catch (e) {
      existing.closed = true;
      await existing.save();
    }
  }

  const number = await nextResponsibilitiesTicket();
  const supportRoleRaw = configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID");
  const supportRole = Array.isArray(supportRoleRaw) ? supportRoleRaw[0] : supportRoleRaw;
  const rawCategoryId = configProvider.get("RESPONSIBILITIES_CATEGORY_ID");
  const categoryId = rawCategoryId ? String(Array.isArray(rawCategoryId) ? rawCategoryId[0] : rawCategoryId).trim() : null;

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

  if (supportRole) {
    const roleId = supportRole.trim();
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

  const mgmtRoles = configProvider.getArray("RESPONSIBILITIES_MANAGEMENT_ROLE_ID");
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

  const channel = await guild.channels.create({
    name: `responsibilities-${number}`,
    type: ChannelType.GuildText,
    parent: categoryId,
    topic: `Responsibilities Application | OwnerID:${user.id} | Number:${number}`,
    permissionOverwrites: validPermissionOverwrites,
  });

  await ResponsibilitiesTicket.create({
    channelId: channel.id,
    number,
    userId: user.id,
    ticketType: "Responsibilities",
    createdAt: Date.now(),
  });

  const { getAsset } = require("../../utils/core/assetHelper");
  const respAsset = getAsset("Responsibilities");

  const lang = getBotLang(configProvider);
  const supportMentions = supportRole ? `<@&${supportRole.trim()}>` : "";
  const createdAt = Date.now();

  const ticketDetailsText = t("tickets.resp_details", lang, {
    hello: emojis.hello,
    user,
    scroll: emojis.scroll,
    mentions: supportMentions,
    time: timeAgo(createdAt),
  });

  const menuResponses = require('../../data/ticketMenuResponses');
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
      .setEmoji(emojis.success)
      .setStyle(ButtonStyle.Success)
  );

  const closeButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:close")
      .setLabel(t("tickets.close_btn", lang))
      .setEmoji(emojis.error)
      .setStyle(ButtonStyle.Danger)
  );

  const container = new ContainerBuilder();

  if (respAsset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(respAsset.attachmentUrl)
      .setDescription("RESPONSIBILITIES");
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
    files: respAsset.exists ? [respAsset.attachment] : [],
  });

  const serverName = lang === "en"
    ? (configProvider.get("SERVER_NAME_EN") || "Blood")
    : (configProvider.get("SERVER_NAME_AR") || "بلود");
  const welcomeMessage = t("tickets.apply_welcome", lang, { staffType: serverName, customer: emojis.customer });

  await channel.send(welcomeMessage);

  const lineAsset = getAsset("line");
  const lineFile = lineAsset?.attachment || lineAsset?.url;
  if (lineAsset?.exists && lineFile) {
    try {
      await channel.send({
        files: [lineFile],
      });
    } catch (err) {
      console.error("[Responsibilities] Error sending line separator:", err.message);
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

async function getResponsibilitiesTicketData(channelId) {
  try {
    return await ResponsibilitiesTicket.findOne({ channelId });
  } catch (error) {
    console.error("[ResponsibilitiesSystem] Error loading ticket data:", error);
    return null;
  }
}

async function saveResponsibilitiesTicket(channelId, data) {
  try {
    const { _id, __v, ...updateData } = data;
    await ResponsibilitiesTicket.findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (error) {
    console.error("[ResponsibilitiesSystem] Error saving ticket data:", error);
  }
}

module.exports = {
  createResponsibilitiesTicket,
  getResponsibilitiesTicketData,
  saveResponsibilitiesTicket,
};
