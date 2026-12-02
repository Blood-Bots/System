const { SnowflakeUtil } = require("discord.js");
const configProvider = require("../core/configProvider");
const logger = require("../../utils/core/logger");
const emojis = require("../../data/emojis");
const { autoCloseAndDeleteTicket, cleanupTicketDb } = require("./core/actions/ticketAutoClose");
const { t, getBotLang } = require("../../utils/core/i18n");

const Ticket = require("../../models/tickets/Ticket");
const ApplyTicket = require("../../models/tickets/ApplyTicket");
const AdsTicket = require("../../models/tickets/AdsTicket");
const StaffTicket = require("../../models/tickets/StaffTicket");
const ResponsibilitiesTicket = require("../../models/tickets/ResponsibilitiesTicket");
const GirlsApplyTicket = require("../../models/tickets/GirlsApplyTicket");

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
const INACTIVITY_WARN_MS = 25 * 60 * 1000;
const warnedTickets = new Set();
let isChecking = false;

function clearInactivityWarning(channelId) {
  if (warnedTickets.has(channelId)) {
    warnedTickets.delete(channelId);
  }
}

async function checkInactivity(client) {
  if (isChecking) return;
  isChecking = true;

  try {
    const isSupportEnabled = configProvider.get("TICKET_INACTIVITY_CLOSE") === true || configProvider.get("TICKET_INACTIVITY_CLOSE") === "true";
    const isStaffEnabled = configProvider.get("STAFF_INACTIVITY_CLOSE") === true || configProvider.get("STAFF_INACTIVITY_CLOSE") === "true";
    const isAdsEnabled = configProvider.get("ADS_INACTIVITY_CLOSE") === true || configProvider.get("ADS_INACTIVITY_CLOSE") === "true";
    const isGirlsEnabled = configProvider.get("GIRLS_APPLY_INACTIVITY_CLOSE") === true || configProvider.get("GIRLS_APPLY_INACTIVITY_CLOSE") === "true";
    const isApplyEnabled = configProvider.get("APPLY_INACTIVITY_CLOSE") === true || configProvider.get("APPLY_INACTIVITY_CLOSE") === "true";
    const isRespEnabled = configProvider.get("RESPONSIBILITIES_INACTIVITY_CLOSE") === true || configProvider.get("RESPONSIBILITIES_INACTIVITY_CLOSE") === "true";

    if (!isSupportEnabled && !isStaffEnabled && !isAdsEnabled && !isGirlsEnabled && !isApplyEnabled && !isRespEnabled) {
      isChecking = false;
      return;
    }

    const queries = [];
    if (isSupportEnabled) queries.push(Ticket.find({ closed: { $ne: true }, renamed: { $ne: true } }).lean());
    if (isStaffEnabled) queries.push(StaffTicket.find({ closed: { $ne: true }, renamed: { $ne: true } }).lean());
    if (isApplyEnabled) queries.push(ApplyTicket.find({ closed: { $ne: true }, renamed: { $ne: true } }).lean());
    if (isAdsEnabled) queries.push(AdsTicket.find({ closed: { $ne: true }, renamed: { $ne: true } }).lean());
    if (isGirlsEnabled) queries.push(GirlsApplyTicket.find({ closed: { $ne: true }, renamed: { $ne: true } }).lean());
    if (isRespEnabled) queries.push(ResponsibilitiesTicket.find({ closed: { $ne: true }, renamed: { $ne: true } }).lean());

    const results = await Promise.all(queries);
    const candidateTickets = results.flat().filter(Boolean);

    const now = Date.now();

    for (const ticket of candidateTickets) {
      try {
        const channel = await client.channels.fetch(ticket.channelId).catch(() => null);
        if (!channel) {
          warnedTickets.delete(ticket.channelId);
          await cleanupTicketDb(ticket.channelId);
          continue;
        }

        if (channel.name && channel.name.startsWith("closed-")) {
          warnedTickets.delete(ticket.channelId);
          continue;
        }

        let lastActivityTime = null;
        let hasWarningMessage = false;

        try {
          const messages = await channel.messages.fetch({ limit: 15 }).catch(() => null);
          if (messages && messages.size > 0) {
            for (const msg of messages.values()) {
              const isWarning = msg.author.id === client.user.id && (
                msg.content.includes("تنبيه خمول") ||
                msg.content.includes("Inactivity Warning") ||
                (msg.embeds && msg.embeds.some(e => e.title && (e.title.includes("خمول") || e.title.includes("Inactivity"))))
              );

              if (isWarning) {
                hasWarningMessage = true;
                continue;
              }

              if (!lastActivityTime) {
                lastActivityTime = msg.createdTimestamp;
              }
            }
          }
        } catch (_) {}

        if (!lastActivityTime) {
          lastActivityTime = channel.createdTimestamp || (ticket.createdAt ? new Date(ticket.createdAt).getTime() : now);
        }

        const inactiveDuration = now - lastActivityTime;

        const lang = getBotLang(configProvider);
        if (inactiveDuration >= INACTIVITY_LIMIT_MS) {
          const minutesPassed = Math.round(inactiveDuration / 60000);
          warnedTickets.delete(ticket.channelId);
          await autoCloseAndDeleteTicket(
            channel,
            ticket,
            t("tickets.inactivity_reason", lang, { minutes: minutesPassed }),
            client.user
          );
        }
        else if (inactiveDuration >= INACTIVITY_WARN_MS) {
          const alreadyWarned = warnedTickets.has(ticket.channelId) || hasWarningMessage;
          if (!alreadyWarned) {
            warnedTickets.add(ticket.channelId);
            await channel.send({
              content: `${emojis.warning} ${t("tickets.inactivity_warn", lang, { userId: ticket.userId })}`
            }).catch(() => {});
          }
        }
        else if (inactiveDuration < INACTIVITY_WARN_MS && warnedTickets.has(ticket.channelId)) {
          warnedTickets.delete(ticket.channelId);
        }

      } catch (err) {
        logger.error("TICKETS", `Error processing ticket ${ticket.channelId} during inactivity check:`, err);
      }
    }
  } catch (err) {
    logger.error("TICKETS", "Error during ticket inactivity check:", err);
  } finally {
    isChecking = false;
  }
}

function startTicketInactivityChecker(client, intervalMs = 2 * 60 * 1000) {
  setTimeout(() => checkInactivity(client), 30000);
  setInterval(() => checkInactivity(client), intervalMs);
  logger.success("TICKETS", "Ticket Inactivity Auto-Close Checker initialized (Check every 2m, Limit 30m, Warning at 25m)");
}

module.exports = {
  checkInactivity,
  clearInactivityWarning,
  startTicketInactivityChecker
};
