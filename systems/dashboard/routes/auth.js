const express = require('express');
const passport = require('passport');
const configProvider = require('../../core/configProvider');
const { getCommonData, getAnalyticsData } = require('../middlewares');
const AutoReply = require('../../../models/automation/AutoReply');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();
    const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
    const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;

    router.get("/auth/discord", (req, res, next) => {
        if (!CLIENT_ID || !CLIENT_SECRET) {
            return res.status(500).send("<h1>Authentication Error</h1><p>Discord Client ID/Secret are missing in .env</p>");
        }
        passport.authenticate("discord")(req, res, next);
    });

    router.get(
        "/auth/discord/callback",
        (req, res, next) => {
            if (!CLIENT_ID || !CLIENT_SECRET) return res.redirect("/login");
            passport.authenticate("discord", { failureRedirect: "/login" })(req, res, next);
        },
        (req, res) => res.redirect("/dashboard")
    );

    router.get("/logout", (req, res) => {
        req.logout(() => {
            res.redirect("/login");
        });
    });

    router.get("/login", (req, res) => {
        if (req.isAuthenticated()) return res.redirect("/dashboard");
        res.render("login");
    });

    router.get("/dashboard", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        const days = parseInt(req.query.days) || 7;

        const [autoRepliesCount, commonData, { stats, todayStats }] = await Promise.all([
            AutoReply.countDocuments({ guildId }),
            getCommonData(client),
            getAnalyticsData(guildId, days)
        ]);

        const guild = client.guilds.cache.get(guildId);
        const guildIcon = guild ? guild.iconURL({ size: 128 }) : null;

        res.render("dashboard", { 
            user: req.user, 
            autoRepliesCount,
            stats,
            todayStats,
            days,
            guildMemberCount: commonData.guildMemberCount,
            guildIcon,
            ...commonData
        });
    });

    return router;
};
