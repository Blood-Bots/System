const { EmbedBuilder } = require("discord.js");
const emojis = require("../../../../data/emojis");
const configProvider = require("../../../core/configProvider");
const logger = require("../../../../utils/core/logger");
const { ticketCache } = require("../../../../utils/core/cache");
const { generateTranscriptData } = require("../../../../utils/features/transcriptUtils");
const { t, getBotLang } = require("../../../../utils/core/i18n");

const Ticket = require("../../../../models/tickets/Ticket");
const ApplyTicket = require("../../../../models/tickets/ApplyTicket");
const AdsTicket = require("../../../../models/tickets/AdsTicket");
const StaffTicket = require("../../../../models/tickets/StaffTicket");
const ResponsibilitiesTicket = require("../../../../models/tickets/ResponsibilitiesTicket");
const GirlsApplyTicket = require("../../../../models/tickets/GirlsApplyTicket");
const Transcript = require("../../../../models/tickets/Transcript");

async function cleanupTicketDb(channelId) {
  try {
    ticketCache.delete(channelId);
    await Promise.allSettled([
      Ticket.deleteOne({ channelId }),
      ApplyTicket.deleteOne({ channelId }),
      AdsTicket.deleteOne({ channelId }),
      StaffTicket.deleteOne({ channelId }),
      ResponsibilitiesTicket.deleteOne({ channelId }),
      GirlsApplyTicket.deleteOne({ channelId }),
    ]);
  } catch (err) {
    logger.error("TICKETS", `Error cleaning ticket DB for ${channelId}:`, err);
  }
}

async function autoCloseAndDeleteTicket(channel, ticket, reason = null, closerUser = null) {
  if (!channel) return;
  const lang = getBotLang(configProvider);
  const finalReason = reason || t("tickets.auto_close_reason_default", lang);
  const channelId = channel.id;

  try {
    let transcriptRecord = null;
    let transcriptUrl = null;
    try {
      const messagesData = await generateTranscriptData(channel).catch(() => []);
      if (messagesData && messagesData.length > 0) {
        transcriptRecord = await Transcript.create({
          channelId: channel.id,
          channelName: channel.name,
          messages: messagesData,
          userId: ticket.userId,
          openerId: ticket.userId,
          closerId: closerUser ? closerUser.id : (channel.client.user ? channel.client.user.id : "SYSTEM")
        }).catch(err => {
          logger.error("TICKETS", `Failed to save transcript for ${channelId}:`, err);
          return null;
        });

        if (transcriptRecord) {
          const baseUrl = configProvider.get("BASE_URL") || process.env.BASE_URL || `http://localhost:${process.env.PORT || 2656}`;
          transcriptUrl = `${baseUrl}/transcript/${transcriptRecord.shortId}`;
        }
      }
    } catch (err) {
      logger.error("TICKETS", `Transcript generation error for ticket channel ${channel.name}:`, err);
    }

    const closerDisplay = closerUser 
      ? `<@${closerUser.id}>` 
      : `${channel.client.user ? `<@${channel.client.user.id}>` : t("tickets.auto_close_bot", lang)} ${t("tickets.auto_close_closer_suffix", lang)}`;

    const transcriptText = transcriptUrl
      ? `${emojis.link} ${t("tickets.auto_close_view_transcript", lang, { url: transcriptUrl })}`
      : t("tickets.auto_close_no_msgs", lang);

    const transcriptEmbed = new EmbedBuilder()
      .setColor(0xe056fd)
      .setTitle(t("tickets.auto_close_embed_title", lang, { emoji: emojis.stats, channel: channel.name }))
      .setDescription(
        t("tickets.auto_close_embed_desc", lang, {
          number: ticket.number || "N/A",
          type: ticket.ticketType || ticket.applyType || t("tickets.type_unknown", lang),
          userId: ticket.userId,
          reason: finalReason,
          closer: closerDisplay,
          transcript: transcriptText,
        })
      )
      .setTimestamp();

    let logChannelId;
    const type = (ticket.ticketType || ticket.applyType || "").toLowerCase();
    const isGirlsTicket = type.includes("girls") || type.includes("بنات") || ticket.applyType === "apply_girls" || ticket.applyType === "girls_verify";

    if (type.includes("ads")) {
      logChannelId = configProvider.get("ADS_LOG_CHANNEL_ID");
    } else if (type.includes("staff")) {
      logChannelId = configProvider.get("STAFF_LOG_CHANNEL_ID");
    } else if (type.includes("responsibilities")) {
      logChannelId = configProvider.get("RESPONSIBILITIES_LOG_CHANNEL_ID");
    } else if (isGirlsTicket) {
      logChannelId = configProvider.get("GIRLS_APPLY_LOG_CHANNEL_ID");
    } else if (ticket.applyType) {
      logChannelId = configProvider.get("APPLY_LOG_CHANNEL_ID");
    } else {
      logChannelId = configProvider.get("SUPPORT_LOG_CHANNEL_ID");
    }

    if (!logChannelId) {
      logChannelId = configProvider.get("LOG_CHANNEL_ID");
    }

    if (logChannelId && channel.guild) {
      try {
        const logChannel = await channel.guild.channels.fetch(logChannelId).catch(() => null);
        if (logChannel) {
          await logChannel.send({ embeds: [transcriptEmbed] }).catch(() => {});
        }
      } catch (logErr) {
        logger.error("TICKETS", "Error sending transcript to log channel:", logErr);
      }
    }

    try {
      if (channel.client && channel.client.users) {
        const opener = await channel.client.users.fetch(ticket.userId).catch(() => null);
        if (opener) {
          const dmUrlLine = transcriptUrl ? t("tickets.auto_close_dm_url", lang, { emoji: emojis.link, url: transcriptUrl }) : "";
          await opener.send({
            content: `${emojis.warning} ${t("tickets.auto_close_dm", lang, { reason: finalReason, urlLine: dmUrlLine })}`,
            embeds: [transcriptEmbed]
          }).catch(() => {});
        }
      }
    } catch (_) {}

    const noticeUrlLine = transcriptUrl ? t("tickets.auto_close_notice_url", lang, { url: transcriptUrl }) : "";
    const channelNoticeEmbed = new EmbedBuilder()
      .setColor(0xe056fd)
      .setTitle(t("tickets.auto_close_notice_title", lang, { emoji: emojis.ticketClose }))
      .setDescription(
        t("tickets.auto_close_notice_desc", lang, {
          reason: finalReason,
          closer: closerDisplay,
          urlLine: noticeUrlLine,
          loading: emojis.loading,
        })
      )
      .setTimestamp();

    await channel.send({ embeds: [channelNoticeEmbed] }).catch(() => {});

    try {
      const TicketStats = require("../../../../models/tickets/TicketStats");
      const createdAt = ticket.createdAt ? new Date(ticket.createdAt).getTime() : channel.createdTimestamp;
      const resolutionSeconds = Math.max(1, Math.round((Date.now() - createdAt) / 1000));
      await TicketStats.findOneAndUpdate(
        { channelId: channel.id },
        {
          $set: {
            ticketNumber: ticket.number || 0,
            ticketType: ticket.ticketType || ticket.applyType || t("tickets.type_support", lang),
            userId: ticket.userId,
            claimedBy: ticket.claimedBy || null,
            closedAt: new Date(),
            closedBy: closerUser ? closerUser.id : "SYSTEM_AUTO_CLOSE",
            resolutionTimeSeconds: resolutionSeconds,
          },
          $setOnInsert: {
            createdAt: new Date(createdAt),
          }
        },
        { upsert: true }
      ).catch(() => {});
    } catch (_) {}

    await cleanupTicketDb(channelId);

    setTimeout(async () => {
      try {
        await channel.delete(`Ticket Auto-Closed: ${reason}`).catch(() => {});
      } catch (delErr) {
        logger.error("TICKETS", `Error deleting ticket channel ${channelId}:`, delErr);
      }
    }, 3000);

  } catch (err) {
    logger.error("TICKETS", `Error in autoCloseAndDeleteTicket for channel ${channelId}:`, err);
    await cleanupTicketDb(channelId);
    await channel.delete().catch(() => {});
  }
}

module.exports = {
  autoCloseAndDeleteTicket,
  cleanupTicketDb
};

