const cron = require("node-cron");
const UserStats = require('../../models/users/UserStats');
const Ticket = require('../../models/tickets/Ticket');
const ApplyTicket = require('../../models/tickets/ApplyTicket');
const AdsTicket = require('../../models/tickets/AdsTicket');
const StaffTicket = require('../../models/tickets/StaffTicket');
const ResponsibilitiesTicket = require('../../models/tickets/ResponsibilitiesTicket');
const logger = require('../../utils/core/logger');

const cronLocks = new Set();
const MAX_TICKET_CLEANUP_PER_RUN = 100;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withCronLock(lockName, fn) {
  if (cronLocks.has(lockName)) {
    logger.warn("CRON", `Skipped "${lockName}" because a previous run is still active.`);
    return;
  }
  cronLocks.add(lockName);
  try {
    await fn();
  } finally {
    cronLocks.delete(lockName);
  }
}

module.exports = (client) => {
  cron.schedule("0 2 * * 6", () => withCronLock("weekly_reset", async () => {
    logger.info("CRON", "Weekly Reset Triggered (Saturday 2:00 AM Egypt Time)...");
    try {
      const now = new Date();
      await UserStats.updateMany(
        {},
        {
          $set: {
            "messages.weekly": 0,
            "voice.weekly": 0,
            "messages.lastWeeklyResetDate": now,
            "voice.lastWeeklyResetDate": now,
          },
        }
      );
      logger.success("CRON", "Weekly stats have been reset successfully.");
    } catch (error) {
      logger.error("CRON", "Error resetting weekly stats", error);
    }
  }), {
    timezone: "Africa/Cairo"
  });

  cron.schedule("0 * * * *", () => withCronLock("ticket_cleanup", async () => {
    const ticketModels = [
      { name: "Standard", model: Ticket },
      { name: "Apply", model: ApplyTicket },
      { name: "Ads", model: AdsTicket },
      { name: "Staff", model: StaffTicket },
      { name: "Responsibilities", model: ResponsibilitiesTicket }
    ];

    let totalDeleted = 0;

    for (const { name, model } of ticketModels) {
      const remaining = MAX_TICKET_CLEANUP_PER_RUN - totalDeleted;
      if (remaining <= 0) break;

      try {
        const closedTickets = await model.find({ closed: true }).limit(remaining);

        if (closedTickets.length > 0) {
          for (const ticket of closedTickets) {
            if (totalDeleted >= MAX_TICKET_CLEANUP_PER_RUN) break;
            try {
              const channel = client.channels.cache.get(ticket.channelId) ||
                await client.channels.fetch(ticket.channelId).catch(() => null);

              if (channel) {
                await channel.delete(`Automated cleanup of closed tickets`).catch(async (err) => {
                  if (err?.retryAfter || err?.status === 429) {
                    const waitMs = Math.ceil((err.retryAfter || 2) * 1000);
                    await sleep(waitMs);
                  } else if (err.code !== 10003) {
                    logger.warn("CRON", `[TICKET CLEANUP] Could not delete channel ${ticket.channelId}: ${err.message}`);
                  }
                });
                await sleep(150);
              }
            } catch (err) {
            }

            await ticket.deleteOne();
            totalDeleted++;
          }
        }
      } catch (err) {
        logger.error("CRON", `[TICKET CLEANUP] Error cleaning ${name} tickets`, err);
      }
    }
  }));
};
