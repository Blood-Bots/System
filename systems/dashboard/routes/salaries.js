const express = require('express');
const configProvider = require('../../core/configProvider');
const SalaryLog = require('../../../models/features/SalaryLog');
const UserStats = require('../../../models/users/UserStats');
const { getCommonData } = require('../middlewares');
const { calculateSalaryAmount, parseSalaryTiers } = require('../../automation/autoTopMessage');
const logger = require('../../../utils/core/logger');

function formatCurrency(amount) {
    if (!amount || amount <= 0) return "0";
    if (amount >= 1_000_000_000) {
        const b = Math.round((amount / 1_000_000_000) * 100) / 100;
        return `${b}b`;
    }
    if (amount >= 1_000_000) {
        const m = Math.round((amount / 1_000_000) * 100) / 100;
        return `${m}m`;
    }
    return Math.round(amount).toLocaleString('en-US');
}

let salaryStatsCache = null;
let salaryStatsCacheExpiresAt = 0;

function clearSalaryStatsCache() {
    salaryStatsCache = null;
    salaryStatsCacheExpiresAt = 0;
}

async function computeSalaryStats(client) {
    if (salaryStatsCache && Date.now() < salaryStatsCacheExpiresAt) {
        return salaryStatsCache;
    }

    const guildId = configProvider.get("GUILD_ID");
    const salaryTiersConfig = configProvider.get("SALARY_TIERS") || "";

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setUTCHours(0, 0, 0, 0);

    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    const yesterdayEnd = new Date(todayStart);

    const [allTimeLogs, yesterdayLogs, todayLogs, rawTop] = await Promise.all([
        SalaryLog.find({ guildId }).lean(),
        SalaryLog.find({ guildId, date: { $gte: yesterdayStart, $lt: yesterdayEnd } }).lean(),
        SalaryLog.find({ guildId, date: { $gte: todayStart } }).lean(),
        UserStats.find({ guildId, "messages.daily": { $gt: 0 } })
            .sort({ "messages.daily": -1 })
            .limit(80)
            .lean()
    ]);

    const allTimeTotalAmount = allTimeLogs.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    const yesterdayTotalAmount = yesterdayLogs.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    let todayTotalAmount = todayLogs.reduce((acc, curr) => acc + (curr.amount || 0), 0);

    const guild = client.guilds.cache.get(guildId) || null;
    const topUsers = [];
    let calculatedTodayLiveTotal = 0;

    for (let i = 0; i < rawTop.length; i++) {
        const u = rawTop[i];
        if (!u.messages || !u.messages.daily || u.messages.daily <= 0) continue;

        const member = guild ? guild.members.cache.get(u.userId) : null;
        if (!member || member.user?.bot) continue;
        if (member.permissions?.has("Administrator")) continue;

        const msgs = u.messages.daily;
        const salaryAmount = calculateSalaryAmount(msgs, salaryTiersConfig);
        calculatedTodayLiveTotal += salaryAmount;

        topUsers.push({
            rank: topUsers.length + 1,
            userId: u.userId,
            displayName: member.displayName || member.user.username,
            username: member.user.username,
            avatar: member.user.displayAvatarURL({ extension: 'png', size: 128 }),
            dailyMessages: msgs,
            salaryAmount,
            formattedSalary: formatCurrency(salaryAmount)
        });

        if (topUsers.length >= 15) break;
    }

    if (todayLogs.length === 0) {
        todayTotalAmount = calculatedTodayLiveTotal;
    }

    const result = {
        success: true,
        allTimeTotalAmount,
        allTimeFormatted: formatCurrency(allTimeTotalAmount),
        yesterdayTotalAmount,
        yesterdayFormatted: formatCurrency(yesterdayTotalAmount),
        todayTotalAmount,
        todayFormatted: formatCurrency(todayTotalAmount),
        parsedTiers: parseSalaryTiers(salaryTiersConfig),
        topUsers
    };

    salaryStatsCache = result;
    salaryStatsCacheExpiresAt = Date.now() + 30000; // 30s cache
    return result;
}

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/salaries", checkAdminMiddleware, async (req, res) => {
        try {
            const [commonData, initialStats] = await Promise.all([
                getCommonData(client),
                computeSalaryStats(client).catch(() => null)
            ]);
            const salaryTiers = configProvider.get("SALARY_TIERS") || "";
            const autoTopChannelId = configProvider.get("AUTO_TOP_CHANNEL_ID") || "";
            const salaryIgnoredChannels = configProvider.getArray("SALARY_IGNORED_CHANNELS") || [];
            const salaryMessagesPerCount = Math.max(1, parseInt(configProvider.get("SALARY_MESSAGES_PER_COUNT", "1"), 10) || 1);
            
            res.render("salaries", {
                user: req.user,
                active: 'salaries',
                salaryTiers,
                autoTopChannelId,
                salaryIgnoredChannels,
                salaryMessagesPerCount,
                initialStats,
                success: req.query.success === '1',
                ...commonData
            });
        } catch (err) {
            logger.error("SERVER", "Error rendering salaries page", err);
            res.status(500).send("Error loading salaries page");
        }
    });

    router.post("/dashboard/salaries", checkAdminMiddleware, async (req, res) => {
        try {
            const { SALARY_TIERS, AUTO_TOP_CHANNEL_ID, SALARY_IGNORED_CHANNELS, SALARY_MESSAGES_PER_COUNT } = req.body;

            const ignoredList = Array.isArray(SALARY_IGNORED_CHANNELS)
                ? SALARY_IGNORED_CHANNELS.map(id => String(id).trim()).filter(Boolean)
                : String(SALARY_IGNORED_CHANNELS || "").split(',').map(id => id.trim()).filter(Boolean);

            const perCount = Math.max(1, Math.min(100, parseInt(SALARY_MESSAGES_PER_COUNT, 10) || 1));

            await configProvider.bulkSet({
                SALARY_TIERS: SALARY_TIERS ? SALARY_TIERS.trim() : "",
                AUTO_TOP_CHANNEL_ID: AUTO_TOP_CHANNEL_ID ? AUTO_TOP_CHANNEL_ID.trim() : "",
                SALARY_IGNORED_CHANNELS: ignoredList.join(','),
                SALARY_MESSAGES_PER_COUNT: String(perCount)
            });

            clearSalaryStatsCache();
            res.redirect("/dashboard/salaries?success=1");
        } catch (err) {
            logger.error("SERVER", "Error saving salary settings", err);
            res.status(500).send("Error saving salary settings");
        }
    });

    router.get("/api/salaries/stats", checkAdminMiddleware, async (req, res) => {
        try {
            const stats = await computeSalaryStats(client);
            res.json(stats);
        } catch (err) {
            logger.error("API", "Error fetching salary stats", err);
            res.status(500).json({ error: "Failed to fetch salary stats" });
        }
    });

    return router;
};
