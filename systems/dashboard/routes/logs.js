const express = require('express');
const configProvider = require('../../core/configProvider');
const LogsConfig = require('../../../models/guild/LogsConfig');
const { getCommonData } = require('../middlewares');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/logs", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            
            let [logsConfig, commonData] = await Promise.all([
                LogsConfig.findOne({ guildId }).lean(),
                getCommonData(client)
            ]);

            if (!logsConfig) {
                logsConfig = await LogsConfig.create({ guildId, events: {} });
            }

            const channels = (commonData.channels || [])
                .filter(c => c.type === 0)
                .sort((a, b) => a.name.localeCompare(b.name));
            
            const eventsData = logsConfig.events ? (logsConfig.events instanceof Map ? Object.fromEntries(logsConfig.events) : logsConfig.events) : {};

            res.render("logs", { 
                user: req.user,
                eventsConfig: eventsData,
                channels: channels,
                success: req.query.success === '1',
                ...commonData
            });
        } catch (error) {
            console.error("[LOGS GET ERROR]", error);
            res.status(500).send("Error loading logs configuration");
        }
    });

    router.post("/dashboard/logs/api/save", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const { eventKey, enabled, channelId } = req.body;
            
            if (!eventKey) {
                return res.status(400).json({ error: "Missing eventKey" });
            }

            let logsConfig = await LogsConfig.findOne({ guildId });
            if (!logsConfig) {
                logsConfig = await LogsConfig.create({ guildId, events: {} });
            }

            logsConfig.events.set(eventKey, { 
                enabled: enabled === true || enabled === "true", 
                channelId: channelId || null 
            });

            await logsConfig.save();

            res.json({ success: true });
        } catch (error) {
            console.error("[LOGS SAVE ERROR]", error);
            res.status(500).json({ error: "Failed to save log configuration" });
        }
    });

    return router;
};
