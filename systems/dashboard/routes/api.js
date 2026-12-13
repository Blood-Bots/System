const express = require('express');
const configProvider = require('../../core/configProvider');
const GuildAnalytics = require('../../../models/guild/GuildAnalytics');
const { getAnalyticsData } = require('../middlewares');
const { getAnalyticDay } = require('../../../utils/features/analyticsHelper');
const logger = require('../../../utils/core/logger');
const { t } = require('../../../utils/core/i18n');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/api/analytics", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        const days = parseInt(req.query.days) || 7;
        const data = await getAnalyticsData(guildId, days);
        res.json(data);
    });

    router.get("/api/leaderboard", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const type = req.query.type || 'messages';
            const period = req.query.period || 'total';
            const search = req.query.search ? req.query.search.trim().toLowerCase() : '';
            const page = Math.max(1, parseInt(req.query.page, 10) || 1);
            const requestedLimit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
            const limit = parseInt(req.query.limit) || 20;

            const UserStats = require('../../../models/users/UserStats');
            
            let sortField = 'messages.total';
            if (type === 'messages') {
                sortField = `messages.${period}`;
            } else if (type === 'voice') {
                sortField = `voice.${period}`;
            } else if (type === 'points') {
                sortField = 'points';
            }

            const docs = await UserStats.find({ guildId })
                .sort({ [sortField]: -1 })
                .limit(200)
                .lean();

            const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));

            const lang = res.locals.lang || 'ar';
            const mUnit = t('dash_routes.min_short', lang);
            const hUnit = t('dash_routes.hour_short', lang);
            const formatDuration = (ms) => {
                if (!ms || ms < 60000) return `0${mUnit}`;
                const hours = Math.floor(ms / 3600000);
                const minutes = Math.floor((ms % 3600000) / 60000);
                if (hours > 0) return `${hours}${hUnit} ${minutes}${mUnit}`;
                return `${minutes}${mUnit}`;
            };

            let formatted = docs.map((doc, index) => {
                const member = guild ? guild.members.cache.get(doc.userId) : null;
                const userObj = member ? member.user : client.users.cache.get(doc.userId);
                
                const username = userObj ? userObj.username : `User (${doc.userId})`;
                const displayName = member ? (member.nickname || member.displayName) : (userObj ? (userObj.globalName || userObj.username) : doc.userId);
                const avatar = userObj ? userObj.displayAvatarURL({ extension: 'png', size: 128 }) : 'https://cdn.discordapp.com/embed/avatars/0.png';

                const msgTotal = doc.messages?.total || 0;
                const msgWeekly = doc.messages?.weekly || 0;
                const msgDaily = doc.messages?.daily || 0;

                const voiceTotalMs = doc.voice?.total || 0;
                const voiceWeeklyMs = doc.voice?.weekly || 0;
                const voiceDailyMs = doc.voice?.daily || 0;

                return {
                    rank: index + 1,
                    userId: doc.userId,
                    username,
                    displayName,
                    avatar,
                    messages: {
                        total: msgTotal,
                        weekly: msgWeekly,
                        daily: msgDaily
                    },
                    voice: {
                        totalMs: voiceTotalMs,
                        totalFormatted: formatDuration(voiceTotalMs),
                        weeklyMs: voiceWeeklyMs,
                        weeklyFormatted: formatDuration(voiceWeeklyMs),
                        dailyMs: voiceDailyMs,
                        dailyFormatted: formatDuration(voiceDailyMs)
                    },
                    points: doc.points || 0
                };
            });

            if (search) {
                formatted = formatted.filter(u => 
                    u.username.toLowerCase().includes(search) || 
                    u.displayName.toLowerCase().includes(search) || 
                    u.userId.includes(search)
                );
            }

            const totalCount = formatted.length;
            const totalPages = Math.ceil(totalCount / requestedLimit) || 1;
            const safePage = Math.min(page, totalPages);
            const startIndex = (safePage - 1) * requestedLimit;
            const paginated = formatted.slice(startIndex, startIndex + requestedLimit);

            res.json({
                success: true,
                type,
                period,
                totalCount,
                totalPages,
                currentPage: safePage,
                users: paginated
            });
        } catch (err) {
            logger.error("API", "Error fetching leaderboard", err);
            res.status(500).json({ error: "Failed to fetch leaderboard" });
        }
    });

    router.get("/api/analytics/status", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        
        const guild = client.guilds.cache.get(guildId);
        const today = getAnalyticDay();

        try {
            const todayData = await GuildAnalytics.findOne({ guildId, date: today }) || { joins: 0, leaves: 0, messages: 0 };
            res.json({
                guildMemberCount: guild ? guild.memberCount : 0,
                todayStats: {
                    joins: todayData.joins || 0,
                    leaves: todayData.leaves || 0,
                    messages: todayData.messages || 0
                }
            });
        } catch (err) {
            res.status(500).json({ error: "Internal Server Error" });
        }
    });

    router.get("/api/lookup/:id", checkAdminMiddleware, async (req, res) => {
        const { id } = req.params;
        const guildId = configProvider.get("GUILD_ID");
        const guild = client.guilds.cache.get(guildId);
        
        if (!guild) return res.status(404).json({ error: "Guild not found" });

        try {
            try {
                const member = await guild.members.fetch(id);
                if (member) {
                    return res.json({
                        type: 'user',
                        id: member.id,
                        name: member.user.username,
                        displayName: member.displayName,
                        globalName: member.user.globalName || member.user.username,
                        avatar: member.user.displayAvatarURL({ extension: 'png', size: 256 })
                    });
                }
            } catch (e) {}

            const role = guild.roles.cache.get(id);
            if (role) {
                return res.json({
                    type: 'role',
                    id: role.id,
                    name: role.name,
                    color: role.hexColor,
                    avatar: null
                });
            }

            try {
                const user = await client.users.fetch(id);
                if (user) {
                    return res.json({
                        type: 'user',
                        id: user.id,
                        name: user.username,
                        displayName: user.globalName || user.username,
                        globalName: user.globalName || user.username,
                        avatar: user.displayAvatarURL({ extension: 'png', size: 256 })
                    });
                }
            } catch (e) {}

            res.status(404).json({ error: "Not found" });
        } catch (error) {
            console.error("[LOOKUP API] Error:", error);
            res.status(500).json({ error: "Internal server error" });
        }
    });

    router.get("/api/auth/verify", checkAdminMiddleware, (req, res) => {
        res.json({ success: true, user: req.user.id });
    });

    router.get("/api/guild-emojis", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const guild = await client.guilds.fetch(guildId).catch(() => null);
            if (!guild) return res.status(404).json({ error: "Guild not found" });

            const emojisRaw = await guild.emojis.fetch();
            const emojis = emojisRaw.map(e => ({
                id: e.id,
                name: e.name,
                animated: e.animated,
                url: (typeof e.imageURL === 'function' ? e.imageURL() : null) || `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}`,
                identifier: e.toString()
            }));

            res.json(emojis);
        } catch (err) {
            logger.error("SERVER", "Failed to fetch guild emojis", err);
            res.status(500).json({ error: "Failed to fetch emojis" });
        }
    });

    return router;
};
