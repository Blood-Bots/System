const { ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const emojis = require('../../../../data/emojis');
const configProvider = require('../../../core/configProvider');
const logger = require('../../../../utils/core/logger');
const { getTicketData, saveTicket, canManageTicket, getClaimTimestamp, clearClaimTimestamp } = require('../ticketUtils');
const { addPoints } = require('../../../core/statsSystem');
const { generateTranscriptData } = require('../../../../utils/features/transcriptUtils');
const Transcript = require('../../../../models/tickets/Transcript');
const { t, getBotLang } = require('../../../../utils/core/i18n');

function getTicketLogChannelId(ticket) {
  const type = (ticket.ticketType || "").toLowerCase();
  let logChannelId;
  if (type.includes("ads")) {
    logChannelId = configProvider.get("ADS_LOG_CHANNEL_ID");
  } else if (type.includes("staff")) {
    logChannelId = configProvider.get("STAFF_LOG_CHANNEL_ID");
  } else if (type.includes("responsibilities")) {
    logChannelId = configProvider.get("RESPONSIBILITIES_LOG_CHANNEL_ID");
  } else if (type.includes("girls_apply") || type.includes("بنات") || ticket.applyType === "apply_girls" || ticket.applyType === "girls_verify") {
    logChannelId = configProvider.get("GIRLS_APPLY_LOG_CHANNEL_ID");
  } else if (ticket.applyType) {
    logChannelId = configProvider.get("APPLY_LOG_CHANNEL_ID");
  } else {
    logChannelId = configProvider.get("SUPPORT_LOG_CHANNEL_ID");
  }
  return logChannelId || configProvider.get("LOG_CHANNEL_ID");
}

async function closeTicket(interaction) {
  const lang = getBotLang(configProvider);
  let hasReplied = false;

  try {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
    }

    const channel = interaction.channel;
    const currentTicket = await getTicketData(channel);

    if (!currentTicket) {
      const response = `${emojis.error} ${t("tickets.not_a_ticket", lang)}`;
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
      } else {
        await interaction.reply({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
        hasReplied = true;
      }
      return;
    }

    if (currentTicket.closed) {
      const response = `${emojis.error} ${t("tickets.already_closed", lang)}`;
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
      } else {
        await interaction.reply({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
        hasReplied = true;
      }
      return;
    }

    if (!canManageTicket(interaction.member, currentTicket)) {
      const response = `${emojis.error} ${t("tickets.no_perm_close", lang)}`;
      if (interaction.replied || interaction.deferred) {
        return interaction.followUp({
          content: response,
          flags: MessageFlags.Ephemeral,
        });
      }
      return interaction.reply({
        content: response,
        flags: MessageFlags.Ephemeral,
      });
    }

    await saveTicket(channel.id, { ...currentTicket, closed: true });

    const { ticketCache } = require("../../../../utils/core/cache");
    ticketCache.delete(channel.id);

    const claimedAt = currentTicket.claimedBy ? getClaimTimestamp(channel.id, currentTicket.claimedBy) : null;
    clearClaimTimestamp(channel.id);
    if (claimedAt && currentTicket.claimedBy === interaction.user.id) {
      const elapsedMs = Date.now() - claimedAt;
      if (elapsedMs < 15000) {
        const secondsElapsed = Math.max(1, Math.round(elapsedMs / 1000));
        const newPoints = await addPoints(currentTicket.claimedBy, interaction.guild.id, -5, { allowNegative: true });
        try {
          const alertLogId = getTicketLogChannelId(currentTicket);
          if (alertLogId) {
            const alertChannel = await interaction.guild.channels.fetch(alertLogId).catch(() => null);
            if (alertChannel) {
              const fakeClaimEmbed = new EmbedBuilder()
                .setColor(0xe74c3c)
                .setTitle(t("tickets.antifarm_title", lang, { emoji: emojis.warning }))
                .setDescription(
                  t("tickets.antifarm_desc", lang, {
                    staffId: currentTicket.claimedBy,
                    channel: channel.name,
                    number: currentTicket.number || "N/A",
                    seconds: secondsElapsed,
                    points: newPoints !== null ? newPoints : t("tickets.points_unavailable", lang),
                  })
                )
                .setTimestamp();
              await alertChannel.send({ embeds: [fakeClaimEmbed] }).catch(() => {});
            }
          }
        } catch (_) {}
      }
    }

    const successMessage = `${emojis.success} ${t("tickets.closed_success", lang)}`;
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: successMessage,
        flags: MessageFlags.Ephemeral,
      }).catch(() => { });
    } else {
      await interaction.followUp({
        content: successMessage,
        flags: MessageFlags.Ephemeral,
      }).catch(() => { });
    }
    hasReplied = true;

    const ADS_CLOSED_CATEGORY_ID = configProvider.get("ADS_CLOSED_CATEGORY_ID");
    const APPLY_CLOSED_CATEGORY_ID = configProvider.get("APPLY_CLOSED_CATEGORY_ID");
    const GIRLS_APPLY_CLOSED_CATEGORY_ID = configProvider.get("GIRLS_APPLY_CLOSED_CATEGORY_ID");
    let closedCategoryId = configProvider.get("CLOSED_TICKETS_CATEGORY_ID");

    const rawType = (currentTicket.ticketType || currentTicket.applyType || "").toLowerCase();
    const isGirlsTicket = rawType.includes("girls") || rawType.includes("بنات") || currentTicket.applyType === "apply_girls" || currentTicket.applyType === "girls_verify";

    if (currentTicket.ticketType === "Ads" && ADS_CLOSED_CATEGORY_ID) {
      closedCategoryId = ADS_CLOSED_CATEGORY_ID;
    } else if (isGirlsTicket && GIRLS_APPLY_CLOSED_CATEGORY_ID) {
      closedCategoryId = GIRLS_APPLY_CLOSED_CATEGORY_ID;
    } else if (currentTicket.applyType && APPLY_CLOSED_CATEGORY_ID) {
      closedCategoryId = APPLY_CLOSED_CATEGORY_ID;
    } else if (currentTicket.ticketType === "Staff" && configProvider.get("STAFF_CLOSED_CATEGORY_ID")) {
      closedCategoryId = configProvider.get("STAFF_CLOSED_CATEGORY_ID");
    } else if (currentTicket.ticketType === "Responsibilities" && configProvider.get("RESPONSIBILITIES_CLOSED_CATEGORY_ID")) {
      closedCategoryId = configProvider.get("RESPONSIBILITIES_CLOSED_CATEGORY_ID");
    }

    let newName = channel.name;
    if (!newName.startsWith("closed-")) {
      newName = `closed-${newName}`;
      if (newName.length > 100) newName = newName.substring(0, 100);
    }

    try {
      const editOptions = { name: newName };
      if (closedCategoryId) {
        const parsedClosedCategoryId = String(Array.isArray(closedCategoryId) ? closedCategoryId[0] : closedCategoryId).trim();
        const closedCategory = await channel.guild.channels.fetch(parsedClosedCategoryId).catch(() => null);
        if (closedCategory && closedCategory.type === ChannelType.GuildCategory) {
          editOptions.parent = closedCategory.id;
        }
      }
      await channel.edit(editOptions);
    } catch (e) {
      if (e?.code === 10003) {
        return;
      }
      logger.error("TICKETS", "Channel Edit Error on close", e);
    }

    channel.transcriptPromise = (async () => {
      try {
        const messagesData = await generateTranscriptData(channel);
        if (messagesData && messagesData.length > 0) {
          const transcriptRecord = await Transcript.create({
            channelId: channel.id,
            channelName: channel.name,
            messages: messagesData,
            userId: currentTicket.userId,
            openerId: currentTicket.userId,
            closerId: interaction.user.id
          }); 

          const baseUrl = configProvider.get("BASE_URL") || "http://localhost:3000";
          const transcriptUrl = `${baseUrl}/transcript/${transcriptRecord.shortId}`;

          const transcriptEmbed = new EmbedBuilder()
            .setColor(0x2f3136)
            .setTitle(t("tickets.close_transcript_title", lang, { emoji: emojis.stats, channel: channel.name }))
            .setDescription(
              t("tickets.close_transcript_desc", lang, {
                number: currentTicket.number,
                type: currentTicket.ticketType || currentTicket.applyType || t("tickets.type_unknown", lang),
                userId: currentTicket.userId,
                closer: interaction.user,
                linkEmoji: emojis.link,
                url: transcriptUrl,
              })
            )
            .setTimestamp();

          const logChannelId = getTicketLogChannelId(currentTicket);

          if (logChannelId) {
            const logChannel = await interaction.guild.channels.fetch(logChannelId).catch(() => null);
            if (logChannel) await logChannel.send({ embeds: [transcriptEmbed] }).catch(() => { });
          }

          const opener = await interaction.client.users.fetch(currentTicket.userId).catch(() => null);
          if (opener) await opener.send({ content: `${emojis.success} ${t("tickets.close_dm_opener", lang, { linkEmoji: emojis.link, url: transcriptUrl })}`, embeds: [transcriptEmbed] }).catch(() => { });
          if (interaction.user.id !== currentTicket.userId) {
            await interaction.user.send({ content: `${emojis.success} ${t("tickets.close_dm_closer", lang, { linkEmoji: emojis.link, url: transcriptUrl })}`, embeds: [transcriptEmbed] }).catch(() => { });
          }

          const responsibleStaffId = currentTicket.claimedBy || (interaction.user.id !== currentTicket.userId ? interaction.user.id : null);
          if (responsibleStaffId && opener && opener.id !== responsibleStaffId) {
            try {
              const serverName = lang === "en"
                ? (configProvider.get("SERVER_NAME_EN") || "Blood")
                : (configProvider.get("SERVER_NAME_AR") || configProvider.get("SERVER_NAME_EN") || "Blood");
              const ratingEmbed = new EmbedBuilder()
                .setColor(0xf1c40f)
                .setTitle(t("tickets.rate_title", lang, { emoji: emojis.star }))
                .setDescription(t("tickets.rate_desc", lang, { serverName, staffId: responsibleStaffId }))
                .setFooter({ text: t("tickets.rate_footer", lang) });

              const ratingRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`ticket_rate:1:${responsibleStaffId}:${currentTicket.number || 0}`).setLabel("1 ⭐").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`ticket_rate:2:${responsibleStaffId}:${currentTicket.number || 0}`).setLabel("2 ⭐").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`ticket_rate:3:${responsibleStaffId}:${currentTicket.number || 0}`).setLabel("3 ⭐").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`ticket_rate:4:${responsibleStaffId}:${currentTicket.number || 0}`).setLabel("4 ⭐").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`ticket_rate:5:${responsibleStaffId}:${currentTicket.number || 0}`).setLabel("5 ⭐").setStyle(ButtonStyle.Success)
              );

              const feedbackRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`ticket_feedback:${responsibleStaffId}:${currentTicket.number || 0}`).setLabel(t("tickets.rate_feedback_btn", lang)).setStyle(ButtonStyle.Primary)
              );

              await opener.send({ embeds: [ratingEmbed], components: [ratingRow, feedbackRow] }).catch(() => {});
            } catch (_) {}
          }

          try {
            const TicketStats = require('../../../../models/tickets/TicketStats');
            const createdAt = currentTicket.createdAt ? new Date(currentTicket.createdAt).getTime() : channel.createdTimestamp;
            const resolutionSeconds = Math.max(1, Math.round((Date.now() - createdAt) / 1000));
            await TicketStats.findOneAndUpdate(
              { channelId: channel.id },
              {
                $set: {
                  ticketNumber: currentTicket.number || 0,
                  ticketType: currentTicket.ticketType || currentTicket.applyType || t("tickets.type_support", lang),
                  userId: currentTicket.userId,
                  claimedBy: currentTicket.claimedBy || null,
                  closedAt: new Date(),
                  closedBy: interaction.user.id,
                  resolutionTimeSeconds: resolutionSeconds,
                },
                $setOnInsert: {
                  createdAt: new Date(createdAt),
                }
              },
              { upsert: true }
            );
          } catch (_) {}
        }
      } catch (err) {
        console.error("[CloseTicket] Transcript Error:", err);
      }
    })();

    try {
      const overwrites = channel.permissionOverwrites.cache;
      const newOverwrites = [];
      newOverwrites.push({ id: channel.guild.id, deny: [PermissionFlagsBits.ViewChannel] });

      for (const [id, overwrite] of overwrites) {
        if (id === channel.guild.id) continue;
        if (id === channel.client.user.id || id === channel.guild.ownerId) {
          newOverwrites.push({ id, allow: overwrite.allow.toArray(), deny: overwrite.deny.toArray() });
          continue;
        }

        let role = channel.guild.roles.cache.get(id);
        if (role && role.permissions.has(PermissionFlagsBits.Administrator)) {
          newOverwrites.push({ id, allow: overwrite.allow.toArray(), deny: overwrite.deny.toArray() });
          continue;
        }

        let isAllowedSupportRole = false;
        const type = (currentTicket.ticketType || "").toLowerCase();
        if (type === "ads") {
          if (configProvider.get("ADS_SUPPORT_ROLE_ID") && id === String(configProvider.get("ADS_SUPPORT_ROLE_ID")).trim()) isAllowedSupportRole = true;
        } else if (isGirlsTicket || type === "تكت توثيق بنات" || type === "girls_apply") {
          const girlsRoles = configProvider.getArray("GIRLS_APPLICATION_ROLE_ID");
          if (girlsRoles.includes(id)) isAllowedSupportRole = true;
        } else if (currentTicket.applyType) {
          if (configProvider.getArray("APPLY_ROLES").includes(id)) isAllowedSupportRole = true;
        } else if (type === "staff") {
          if (configProvider.getArray("STAFF_ROLES").includes(id)) isAllowedSupportRole = true;
        } else if (type === "responsibilities") {
          if (configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID") && id === String(configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID")).trim()) isAllowedSupportRole = true;
        } else {
          if (configProvider.getArray("SUPPORT_ROLES").includes(id)) isAllowedSupportRole = true;
        }

        let deptMgmtRoles = [];
        if (type === "ads") {
          deptMgmtRoles = configProvider.getArray("ADS_MANAGEMENT_ROLE_ID");
        } else if (isGirlsTicket || type === "تكت توثيق بنات" || type === "girls_apply") {
          deptMgmtRoles = configProvider.getArray("GIRLS_APPLY_MANAGEMENT_ROLE_ID");
        } else if (currentTicket.applyType) {
          deptMgmtRoles = configProvider.getArray("APPLY_MANAGEMENT_ROLE_ID");
        } else if (type === "staff") {
          deptMgmtRoles = configProvider.getArray("STAFF_MANAGEMENT_ROLE_ID");
        } else if (type === "responsibilities") {
          deptMgmtRoles = configProvider.getArray("RESPONSIBILITIES_MANAGEMENT_ROLE_ID");
        } else {
          deptMgmtRoles = configProvider.getArray("TICKET_MANAGEMENT_ROLE_ID");
        }

        if (deptMgmtRoles.includes(id)) {
          isAllowedSupportRole = true;
        }

        if (isAllowedSupportRole) {
          newOverwrites.push({ id, allow: overwrite.allow.toArray(), deny: overwrite.deny.toArray() });
        }
      }

      await channel.permissionOverwrites.set(newOverwrites).catch(() => { });
    } catch (e) {
      console.error("[CloseTicket] Permissions Error:", e);
    }
  } catch (error) {
    if (error.code !== 40060) {
      console.error(`[CloseTicket] Main Error:`, error);
    }
  }
}

module.exports = { closeTicket, getTicketLogChannelId };