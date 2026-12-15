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
const Counter = require('../../../models/guild/Counter');
const GirlsApplyTicket = require('../../../models/tickets/GirlsApplyTicket');
const path = require("path");
const fs = require("fs");
const configProvider = require('../../core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

async function nextGirlsApplyTicket() {
    return await Counter.getNextSequence("girls_apply");
}

function timeAgo(timestamp) {
    const unixTimestamp = Math.floor(timestamp / 1000);
    return `<t:${unixTimestamp}:R>`;
}

async function createGirlsApplyTicket({
    guild,
    user,
    ticketType = "تقديم بنات",
    typeKey = "girls_apply",
    initialEmbeds = [],
}) {
    const existingTickets = await GirlsApplyTicket.find({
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

    const number = await nextGirlsApplyTicket();

    const rawCategoryId = configProvider.get("GIRLS_APPLY_CATEGORY_ID") || configProvider.get("CATEGORY_ID");
    const categoryId = rawCategoryId ? String(Array.isArray(rawCategoryId) ? rawCategoryId[0] : rawCategoryId).trim() : null;
    let parentId = categoryId;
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

    const rawSupportRoles = configProvider.getArray("GIRLS_APPLICATION_ROLE_ID");
    const supportRoles = rawSupportRoles.filter(roleId => {
        const cleanId = String(roleId).trim();
        return /^\d{17,20}$/.test(cleanId) && guild.roles.cache.has(cleanId);
    });

    supportRoles.forEach(roleId => {
        permissionOverwrites.push({
            id: roleId,
            allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory,
                PermissionFlagsBits.ManageMessages,
            ],
        });
    });

    const mgmtRoles = configProvider.getArray("GIRLS_APPLY_MANAGEMENT_ROLE_ID")
        .filter(mgmtRoleId => {
            const cleanId = String(mgmtRoleId).trim();
            return /^\d{17,20}$/.test(cleanId) && guild.roles.cache.has(cleanId);
        });

    mgmtRoles.forEach((cleanId) => {
        permissionOverwrites.push({
            id: cleanId,
            allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory,
                PermissionFlagsBits.ManageMessages,
            ],
        });
    });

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

    const channelPrefix = typeKey === "girls_verify" ? "girls-verify" : "girls-apply";
    let channel;
    try {
        channel = await guild.channels.create({
            name: `${channelPrefix}-${number}`,
            type: ChannelType.GuildText,
            parent: parentId,
            topic: `Girls Application Info: OwnerID:${user.id} | Type:${ticketType} | Number:${number}`,
            permissionOverwrites: validPermissionOverwrites,
        });
    } catch (error) {
        console.error("[GirlsApplySystem] Failed to create channel:", error);
        throw new Error(`Failed to create channel: ${error.message}`);
    }

    await GirlsApplyTicket.create({
        channelId: channel.id,
        number,
        userId: user.id,
        ticketType: ticketType,
        createdAt: new Date(),
        claimedBy: null,
        closed: false,
        addedUsers: [],
    });

    const lang = getBotLang(configProvider);
    const supportMentions = supportRoles.length > 0 ? supportRoles.map(id => `<@&${id}>`).join(" ") : "";
    const createdAt = Date.now();
    const typeLabel = ticketType === "تقديم بنات" ? t("tickets.girls_type_apply", lang) : t("tickets.girls_type_verify", lang);

    const ticketDetailsText = t("tickets.girls_details", lang, {
        hello: emojis.hello || emojis.ticketClaim,
        user,
        typeLabel,
        emoji: emojis.supportGirls || "🎀",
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
            .setCustomId("girls_apply:actions")
            .setPlaceholder(t("tickets.select_placeholder", lang))
            .addOptions(selectMenuOptions)
    );

    const claimButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("girls_apply:claim")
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
    let girlAsset = getAsset("adara-g");
    if (!girlAsset.exists) {
        girlAsset = getAsset("adara");
    }

    const container = new ContainerBuilder();

    if (girlAsset.exists) {
        const mediaItem = new MediaGalleryItemBuilder()
            .setURL(girlAsset.attachmentUrl)
            .setDescription("GIRLS PANEL");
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
        files: girlAsset.exists ? [girlAsset.attachment] : [],
    });

    if (initialEmbeds && initialEmbeds.length > 0) {
        const embedPayload = { embeds: initialEmbeds };
        if (girlAsset.exists) {
            embedPayload.files = [girlAsset.attachment];
            initialEmbeds.forEach((e) => {
                if (typeof e.setImage === "function") {
                    e.setImage(girlAsset.attachmentUrl);
                } else if (e.data) {
                    e.data.image = { url: girlAsset.attachmentUrl };
                }
            });
        }
        await channel.send(embedPayload);
    }

    const goal = ticketType === "تقديم بنات" ? t("tickets.girls_goal_apply", lang) : t("tickets.girls_goal_verify", lang);
    const welcomeMessage = t("tickets.girls_welcome", lang, { goal, customer: emojis.customer || "🌸" });

    await channel.send(welcomeMessage);

    const lineAsset = getAsset("line");
    const lineFile = lineAsset?.attachment || lineAsset?.url;
    if (lineAsset?.exists && lineFile) {
        try {
            await channel.send({
                files: [lineFile],
            });
        } catch (err) {
            console.error("[GirlsApply] Error sending line separator:", err.message);
        }
    }

    const claimContainer = new ContainerBuilder().addActionRowComponents(claimButton);
    await channel.send({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
        components: [claimContainer],
    });

    return channel;
}

module.exports = { createGirlsApplyTicket };
