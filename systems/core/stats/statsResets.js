const UserStats = require('../../../models/users/UserStats');
const logger = require('../../../utils/core/logger');
const { getLastWeeklyReset, getLastDailyReset, getLastMonthlyReset } = require('./statsTimeUtils');

function scheduleDailyReset() {
  setInterval(async () => {
    const now = new Date();
    const egyptStr = now.toLocaleString("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23" });
    const [datePart, timePart] = egyptStr.split(", ");
    const [egyptHour, egyptMinute] = timePart.split(":").map(Number);
    const egyptDayIndex = new Date(egyptStr).getDay();
    const egyptDateObj = new Date(egyptStr);
    const egyptDayOfMonth = egyptDateObj.getDate();

    if (egyptHour === 2 && egyptMinute === 0) {
      logger.info("STATS", `Global Daily Reset (Egypt Time 02:00 AM) Triggered... (Now: ${egyptStr})`);

      try {
        await UserStats.updateMany(
          {},
          [
            {
              $set: {
                "messages.lastDaily": "$messages.daily",
                "messages.daily": 0,
                "voice.lastDaily": "$voice.daily",
                "voice.daily": 0,
                "messages.lastResetDate": now,
                "voice.lastResetDate": now,
              },
            },
          ],
          { updatePipeline: true }
        );
        logger.success("STATS", "Daily stats have been reset successfully.");

        if (egyptDayIndex === 6) {
          logger.info("STATS", "Global Weekly Reset (Egypt Time Saturday 02:00 AM) Triggered...");
          await UserStats.updateMany(
            {},
            [
              {
                $set: {
                  "messages.lastWeekly": "$messages.weekly",
                  "messages.weekly": 0,
                  "voice.lastWeekly": "$voice.weekly",
                  "voice.weekly": 0,
                  "messages.lastWeeklyResetDate": now,
                  "voice.lastWeeklyResetDate": now,
                }
              }
            ],
            { updatePipeline: true }
          );
          logger.success("STATS", "Weekly stats have been reset successfully.");
        }

        if (egyptDayOfMonth === 1) {
          logger.info("STATS", "Global Monthly Reset (Egypt Time 1st of Month 02:00 AM) Triggered...");
          await UserStats.updateMany(
            {},
            [
              {
                $set: {
                  "messages.lastMonthly": "$messages.monthly",
                  "messages.monthly": 0,
                  "voice.lastMonthly": "$voice.monthly",
                  "voice.monthly": 0,
                  "messages.lastMonthlyResetDate": now,
                  "voice.lastMonthlyResetDate": now,
                }
              }
            ],
            { updatePipeline: true }
          );
          logger.success("STATS", "Monthly stats have been reset successfully.");
        }
      } catch (error) {
        logger.error("STATS", "Error resetting stats", error);
      }
    }
  }, 60 * 1000);
}

async function checkAndPerformMissedResets() {
  try {
    const now = new Date();
    const lastMonthlyResetPoint = new Date(getLastMonthlyReset(now));
    const lastWeeklyResetPoint = new Date(getLastWeeklyReset(now));
    const lastDailyResetTime = new Date(getLastDailyReset(now));

    await UserStats.updateMany(
      { 
        $or: [
          { "messages.lastResetDate": { $lt: lastDailyResetTime } },
          { "messages.lastResetDate": { $exists: false } }
        ]
      },
      [
        {
          $set: {
            "messages.lastDaily": "$messages.daily",
            "messages.daily": 0,
            "messages.lastResetDate": lastDailyResetTime,
          }
        }
      ],
      { updatePipeline: true }
    );

    await UserStats.updateMany(
      { 
        $or: [
          { "voice.lastResetDate": { $lt: lastDailyResetTime } },
          { "voice.lastResetDate": { $exists: false } }
        ]
      },
      [
        {
          $set: {
            "voice.lastDaily": "$voice.daily",
            "voice.daily": 0,
            "voice.lastResetDate": lastDailyResetTime,
          }
        }
      ],
      { updatePipeline: true }
    );

    await UserStats.updateMany(
      {
        $or: [
          { "messages.lastWeeklyResetDate": { $lt: lastWeeklyResetPoint } },
          { "messages.lastWeeklyResetDate": { $exists: false } }
        ]
      },
      [
        {
          $set: {
            "messages.lastWeekly": "$messages.weekly",
            "messages.weekly": 0,
            "messages.lastWeeklyResetDate": lastWeeklyResetPoint,
          }
        }
      ],
      { updatePipeline: true }
    );

    await UserStats.updateMany(
      {
        $or: [
          { "voice.lastWeeklyResetDate": { $lt: lastWeeklyResetPoint } },
          { "voice.lastWeeklyResetDate": { $exists: false } }
        ]
      },
      [
        {
          $set: {
            "voice.lastWeekly": "$voice.weekly",
            "voice.weekly": 0,
            "voice.lastWeeklyResetDate": lastWeeklyResetPoint,
          }
        }
      ],
      { updatePipeline: true }
    );

    await UserStats.updateMany(
      {
        $or: [
          { "messages.lastMonthlyResetDate": { $lt: lastMonthlyResetPoint } },
          { "messages.lastMonthlyResetDate": { $exists: false } }
        ]
      },
      [
        {
          $set: {
            "messages.lastMonthly": "$messages.monthly",
            "messages.monthly": 0,
            "messages.lastMonthlyResetDate": lastMonthlyResetPoint,
          }
        }
      ],
      { updatePipeline: true }
    );

    await UserStats.updateMany(
      {
        $or: [
          { "voice.lastMonthlyResetDate": { $lt: lastMonthlyResetPoint } },
          { "voice.lastMonthlyResetDate": { $exists: false } }
        ]
      },
      [
        {
          $set: {
            "voice.lastMonthly": "$voice.monthly",
            "voice.monthly": 0,
            "voice.lastMonthlyResetDate": lastMonthlyResetPoint,
          }
        }
      ],
      { updatePipeline: true }
    );
  } catch (err) {
    logger.error("STATS", "Error running startup reset checks:", err);
  }
}

module.exports = { scheduleDailyReset, checkAndPerformMissedResets };
