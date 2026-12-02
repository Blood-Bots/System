const mongoose = require('mongoose');
const GuildAnalytics = require('../../models/guild/GuildAnalytics');

let lastDatabaseWarning = 0;
const WARNING_INTERVAL_MS = 30000;

function getAnalyticDay(date = new Date()) {
    const d = new Date(date);
    if (d.getUTCHours() >= 22) d.setUTCDate(d.getUTCDate() + 1);
    d.setUTCHours(0, 0, 0, 0);
    return d;
}

function reportDatabaseUnavailable(error) {
    const now = Date.now();
    if (now - lastDatabaseWarning < WARNING_INTERVAL_MS) return;
    lastDatabaseWarning = now;
    const reason = error?.message || 'MongoDB connection is unavailable';
    console.warn(`[ANALYTICS] Statistics update skipped: ${reason}`);
}

async function updateAnalytics(guildId, updates) {
    if (!guildId || !updates || mongoose.connection.readyState !== 1) {
        reportDatabaseUnavailable();
        return null;
    }

    const inc = Object.fromEntries(
        Object.entries(updates).filter(([, value]) => Number.isFinite(value))
    );
    if (!Object.keys(inc).length) return null;

    try {
        return await GuildAnalytics.findOneAndUpdate(
            { guildId, date: getAnalyticDay() },
            { $inc: inc },
            { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        );
    } catch (error) {
        reportDatabaseUnavailable(error);
        return null;
    }
}

module.exports = { updateAnalytics, getAnalyticDay };
