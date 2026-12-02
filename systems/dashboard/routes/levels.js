const express = require('express');
const configProvider = require('../../core/configProvider');
const { getCommonData } = require('../middlewares');
const LevelConfig = require('../../../models/features/LevelConfig');
const { DEFAULT_LEVEL_MESSAGE, invalidateLevelConfigCache } = require('../../automation/levelSystem');
const logger = require('../../../utils/core/logger');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/levels", checkAdminMiddleware, async (req, res) => {
        try {
            const commonData = await getCommonData(client);
            const guildId = configProvider.get("GUILD_ID") || (client.guilds.cache.first() ? client.guilds.cache.first().id : null);

            let levelConfig = await LevelConfig.findOne({ guildId }).lean();
            if (!levelConfig) {
                levelConfig = await LevelConfig.create({
                    guildId,
                    enabled: false,
                    channelId: "",
                    messageText: DEFAULT_LEVEL_MESSAGE,
                    rewards: []
                });
            }

            const guild = guildId ? (client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null)) : null;
            const roles = guild
                ? guild.roles.cache
                    .filter(r => r.id !== guild.id && !r.managed)
                    .sort((a, b) => b.position - a.position)
                    .map(r => ({ id: r.id, name: r.name, hexColor: r.hexColor }))
                : (commonData.roles || []);

            res.render("levels", {
                user: req.user,
                active: 'levels',
                guildName: guild ? guild.name : (commonData.serverNameAr || 'Server'),
                levelEnabled: Boolean(levelConfig.enabled),
                levelChannelId: levelConfig.channelId || "",
                levelMessageText: levelConfig.messageText || DEFAULT_LEVEL_MESSAGE,
                defaultLevelMessage: DEFAULT_LEVEL_MESSAGE,
                rewards: Array.isArray(levelConfig.rewards) ? levelConfig.rewards : [],
                rolesList: roles,
                success: req.query.success === '1',
                ...commonData
            });
        } catch (err) {
            logger.error("SERVER", "Error rendering levels settings page", err);
            res.status(500).send("Error loading levels settings page");
        }
    });

    router.post("/dashboard/levels", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID") || (client.guilds.cache.first() ? client.guilds.cache.first().id : null);
            const { LEVEL_SYSTEM_ENABLED, LEVEL_CHANNEL_ID, LEVEL_MESSAGE_TEXT, REWARDS_JSON } = req.body;

            const isEnabled = LEVEL_SYSTEM_ENABLED === "true" || LEVEL_SYSTEM_ENABLED === "on" || LEVEL_SYSTEM_ENABLED === "1";
            const channelId = LEVEL_CHANNEL_ID ? String(LEVEL_CHANNEL_ID).trim() : "";
            const messageText = LEVEL_MESSAGE_TEXT && String(LEVEL_MESSAGE_TEXT).trim()
                ? String(LEVEL_MESSAGE_TEXT).trim()
                : DEFAULT_LEVEL_MESSAGE;

            let parsedRewards = [];
            if (REWARDS_JSON) {
                try {
                    const raw = JSON.parse(REWARDS_JSON);
                    if (Array.isArray(raw)) {
                        parsedRewards = raw
                            .filter(r => r && Number(r.level) >= 1 && r.roleId)
                            .map(r => ({
                                level: Math.max(1, Math.floor(Number(r.level))),
                                type: ['chat', 'voice', 'both'].includes(r.type) ? r.type : 'chat',
                                roleId: String(r.roleId).trim()
                            }))
                            .sort((a, b) => a.level - b.level);
                    }
                } catch (_) {}
            }

            await LevelConfig.findOneAndUpdate(
                { guildId },
                {
                    $set: {
                        enabled: isEnabled,
                        channelId,
                        messageText,
                        rewards: parsedRewards
                    }
                },
                { upsert: true, returnDocument: 'after' }
            );

            invalidateLevelConfigCache(guildId);
            res.redirect("/dashboard/levels?success=1");
        } catch (err) {
            logger.error("SERVER", "Error saving levels settings", err);
            res.status(500).send("Error saving levels settings");
        }
    });

    return router;
};

