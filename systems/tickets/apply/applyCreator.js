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
const emojis = require('../../../data/emojis');
const configProvider = require('../../core/configProvider');
const path = require("path");
const fs = require("fs");

const { nextApplyTicket, getApplyTypeEmoji, timeAgo } = require('./applyUtils');
const { t, getBotLang } = require('../../../utils/core/i18n');

async function createApplyTicket({
  guild,
  user,
  applyType = "Admin",
  categoryId,
  initialEmbeds = [],
}) {
  const existingTickets = await require('../../../models/tickets/ApplyTicket').find({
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

  const number = await nextApplyTicket();

  const getAllowedRoleIdsForApplyType = (t) => {
    if (t === "تكت توثيق بنات") {
      return configProvider.getArray("GIRLS_APPLICATION_ROLE_ID");
    }
    const applyRoles = configProvider.getArray("APPLY_ROLES");

    return [...new Set([...applyRoles])];
  };

  const rawCategoryId = categoryId;
  const parsedCategoryId = rawCategoryId ? String(Array.isArray(rawCategoryId) ? rawCategoryId[0] : rawCategoryId).trim() : null;
  let parentId = parsedCategoryId;
  if (parentId) {
    try {
      const category = await guild.channels.fetch(parentId).catch(() => null);
      if (!category || category.type !== ChannelType.GuildCategory) {
        parentId = null;
      }
    } catch (err) {
      parentId = null;
    }
  }

  const allowedRoleIds = getAllowedRoleIdsForApplyType(applyType);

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

  allowedRoleIds.forEach((roleId) => {
    if (roleId && /^\d{17,20}$/.test(roleId)) {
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
  });

  const mgmtRoles = configProvider.getArray("APPLY_MANAGEMENT_ROLE_ID");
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

  let channel;
  try {
    channel = await guild.channels.create({
      name: `apply-${number}`,
      type: ChannelType.GuildText,
      parent: parentId,
      topic: `Admin Application Info: OwnerID:${user.id} | Type:${applyType} | Number:${number}`,
      permissionOverwrites: validPermissionOverwrites,
    });
  } catch (error) {
    console.error("[ApplySystem] Failed to create channel:", error);
    throw new Error(`Failed to create channel: ${error.message}`);
  }

  await require('../../../models/tickets/ApplyTicket').create({
    channelId: channel.id,
    number,
    userId: user.id,
    applyType,
    createdAt: new Date(),
    claimedBy: null,
    closed: false,
    addedUsers: [],
  });

  let supportMentions = "";
  if (applyType === "تقديم اداره" || applyType === "Admin" || applyType === "نقل") {
    const applyRoles = configProvider.getArray("APPLY_ROLES").filter(r => r && guild.roles.cache.has(String(r).trim()));
    supportMentions = applyRoles.map((r) => `<@&${r}>`).join(" ");
  } else if (applyType === "تكت توثيق بنات") {
    const girlsRoles = configProvider.getArray("GIRLS_APPLICATION_ROLE_ID").filter(r => r && guild.roles.cache.has(String(r).trim()));
    supportMentions = girlsRoles.map((r) => `<@&${r}>`).join(" ");
  }

  const lang = getBotLang(configProvider);
  const createdAt = Date.now();
  const applyTypeEmoji = getApplyTypeEmoji(applyType);

  const supportDetailsText = t("tickets.apply_details", lang, {
    hello: emojis.hello,
    user,
    type: applyType,
    emoji: applyTypeEmoji,
    mentions: supportMentions,
    time: timeAgo(createdAt),
  });

  const menuData = require('../../../data/applyMenuResponses');
  const selectMenuOptions = menuData.map((option) => ({
    label: option.label,
    value: option.value,
    emoji: option.emoji || undefined,
  }));

  const selectMenu = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("apply:actions")
      .setPlaceholder(t("tickets.select_placeholder", lang))
      .addOptions(selectMenuOptions)
  );

  const claimButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("apply:claim")
      .setLabel(t("tickets.claim_btn", lang))
      .setEmoji(emojis.ticket)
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
  const targetKey = applyType === "تكت توثيق بنات" ? "adara-g" : "adara";
  let applyAsset = getAsset(targetKey);
  if (!applyAsset.exists) {
    applyAsset = getAsset("adara");
  }

  const container = new ContainerBuilder();

  if (applyAsset.exists) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL(applyAsset.attachmentUrl)
      .setDescription("APPLY");
    const media = new MediaGalleryBuilder().addItems(mediaItem);
    container.addMediaGalleryComponents(media);
  }

  container
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(supportDetailsText)
    )
    .addActionRowComponents(selectMenu)
    .addActionRowComponents(closeButton);

  try {
    await channel.send({
      flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
      components: [container],
      files: applyAsset.exists ? [applyAsset.attachment] : [],
    });
  } catch (err) {
    console.error("[ApplySystem] Error sending main control panel:", err);
  }

  if (initialEmbeds && initialEmbeds.length > 0) {
    const embedPayload = { embeds: initialEmbeds };
    if (applyAsset.exists) {
      embedPayload.files = [applyAsset.attachment];
      initialEmbeds.forEach((e) => {
        if (typeof e.setImage === "function") {
          e.setImage(applyAsset.attachmentUrl);
        } else if (e.data) {
          e.data.image = { url: applyAsset.attachmentUrl };
        }
      });
    }
    try {
      await channel.send(embedPayload);
    } catch (err) {
      console.error("[ApplySystem] Error sending initial embeds:", err);
    }
  }

  const serverName = lang === "en"
    ? (configProvider.get("SERVER_NAME_EN") || "Blood")
    : (configProvider.get("SERVER_NAME_AR") || "بلود");
  const staffType = applyType === "تكت توثيق بنات" ? t("tickets.apply_staff_girls", lang) : serverName;
  const welcomeMessage = t("tickets.apply_welcome", lang, { staffType, customer: emojis.customer });

  try {
    await channel.send(welcomeMessage);
  } catch (err) {
    console.error("[ApplySystem] Error sending welcome message:", err);
  }

  const lineAsset = getAsset("line");
  const lineFile = lineAsset?.attachment || lineAsset?.url;
  if (lineAsset?.exists && lineFile) {
    try {
      await channel.send({
        files: [lineFile],
      });
    } catch (err) {
      console.error("[ApplySystem] Error sending line separator:", err);
    }
  }

  const claimContainer = new ContainerBuilder().addActionRowComponents(
    claimButton
  );

  try {
    await channel.send({
      flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
      components: [claimContainer],
    });
  } catch (err) {
    console.error("[ApplySystem] Error sending claim button:", err);
  }

  return channel;
}

module.exports = {
  createApplyTicket
};
