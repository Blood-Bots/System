const express = require('express');
const configProvider = require('../../core/configProvider');
const SalaryLog = require('../../../models/features/SalaryLog');
const UserStats = require('../../../models/users/UserStats');
const { getCommonData } = require('../middlewares');
const { calculateSalaryAmount, parseSalaryTiers, SALARY_TIERS_CONFIG } = require('../../automation/autoTopMessage');
const logger = require('../../../utils/core/logger');

function formatMillions(amount) {
    if (!amount || amount <= 0) return "0m";
    const m = amount / 1_000_000;
    const rounded = Math.round(m * 100) / 100;
    return `${rounded}m`;
}

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/salaries", checkAdminMiddleware, async (req, res) => {
        try {
            const commonData = await getCommonData(client);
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

            res.redirect("/dashboard/salaries?success=1");
        } catch (err) {
            logger.error("SERVER", "Error saving salary settings", err);
            res.status(500).send("Error saving salary settings");
        }
    });

    router.get("/api/salaries/stats", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const salaryTiersConfig = configProvider.get("SALARY_TIERS") || "";

            const now = new Date();
            const todayStart = new Date(now);
            todayStart.setUTCHours(0, 0, 0, 0);

            const yesterdayStart = new Date(todayStart);
            yesterdayStart.setDate(yesterdayStart.getDate() - 1);

            const yesterdayEnd = new Date(todayStart);

            const allTimeLogs = await SalaryLog.find({ guildId }).lean();
            const yesterdayLogs = await SalaryLog.find({
                guildId,
                date: { $gte: yesterdayStart, $lt: yesterdayEnd }
            }).lean();
            const todayLogs = await SalaryLog.find({
                guildId,
                date: { $gte: todayStart }
            }).lean();

            const allTimeTotalAmount = allTimeLogs.reduce((acc, curr) => acc + (curr.amount || 0), 0);
            const yesterdayTotalAmount = yesterdayLogs.reduce((acc, curr) => acc + (curr.amount || 0), 0);
            let todayTotalAmount = todayLogs.reduce((acc, curr) => acc + (curr.amount || 0), 0);

            const rawTop = await UserStats.find({ guildId })
                .sort({ "messages.daily": -1 })
                .limit(200)
                .lean();

            const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));

            const topUsers = [];
            let calculatedTodayLiveTotal = 0;

            for (let i = 0; i < rawTop.length; i++) {
                const u = rawTop[i];
                if (!u.messages || !u.messages.daily || u.messages.daily <= 0) continue;

                const member = guild ? (guild.members.cache.get(u.userId) || await guild.members.fetch(u.userId).catch(() => null)) : null;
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
                    formattedSalary: formatMillions(salaryAmount)
                });

                if (topUsers.length >= 15) break;
            }

            if (todayLogs.length === 0) {
                todayTotalAmount = calculatedTodayLiveTotal;
            }

            res.json({
                success: true,
                allTimeTotalAmount,
                allTimeFormatted: formatMillions(allTimeTotalAmount),
                yesterdayTotalAmount,
                yesterdayFormatted: formatMillions(yesterdayTotalAmount),
                todayTotalAmount,
                todayFormatted: formatMillions(todayTotalAmount),
                parsedTiers: parseSalaryTiers(salaryTiersConfig),
                topUsers
            });
        } catch (err) {
            logger.error("API", "Error fetching salary stats", err);
            res.status(500).json({ error: "Failed to fetch salary stats" });
        }
    });

    return router;
};
