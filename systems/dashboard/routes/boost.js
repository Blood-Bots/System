const express = require('express');
const configProvider = require('../../core/configProvider');
const { getCommonData } = require('../middlewares');
const BoostConfig = require('../../../models/features/BoostConfig');
const { DEFAULT_BOOST_MESSAGE } = require('../../automation/boostNotifier');
const logger = require('../../../utils/core/logger');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/boost", checkAdminMiddleware, async (req, res) => {
        try {
            const commonData = await getCommonData(client);
            const guildId = configProvider.get("GUILD_ID") || (client.guilds.cache.first() ? client.guilds.cache.first().id : null);

            let boostConfig = await BoostConfig.findOne({ guildId }).lean();
            if (!boostConfig) {
                const legacyChannelId = configProvider.get("BOOST_CHANNEL_ID") || "";
                const legacyMessage = configProvider.get("BOOST_MESSAGE_TEXT") || DEFAULT_BOOST_MESSAGE;
                const rawLegacyEnabled = configProvider.get("BOOST_SYSTEM_ENABLED");
                const legacyEnabled = rawLegacyEnabled === "true" || rawLegacyEnabled === true || rawLegacyEnabled === "1";

                boostConfig = await BoostConfig.create({
                    guildId,
                    enabled: legacyEnabled,
                    channelId: legacyChannelId,
                    messageText: legacyMessage
                });
            }

            const boostEnabled = Boolean(boostConfig.enabled);
            const boostChannelId = boostConfig.channelId || "";
            const boostMessageText = boostConfig.messageText || DEFAULT_BOOST_MESSAGE;

            res.render("boost", {
                user: req.user,
                active: 'boost',
                boostEnabled,
                boostChannelId,
                boostMessageText,
                defaultBoostMessage: DEFAULT_BOOST_MESSAGE,
                success: req.query.success === '1',
                ...commonData
            });
        } catch (err) {
            logger.error("SERVER", "Error rendering boost settings page", err);
            res.status(500).send("Error loading boost settings page");
        }
    });

    router.post("/dashboard/boost", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID") || (client.guilds.cache.first() ? client.guilds.cache.first().id : null);
            const { BOOST_SYSTEM_ENABLED, BOOST_CHANNEL_ID, BOOST_MESSAGE_TEXT } = req.body;

            const isEnabled = BOOST_SYSTEM_ENABLED === "true" || BOOST_SYSTEM_ENABLED === "on" || BOOST_SYSTEM_ENABLED === "1";
            const channelId = BOOST_CHANNEL_ID ? BOOST_CHANNEL_ID.trim() : "";
            const messageText = BOOST_MESSAGE_TEXT ? BOOST_MESSAGE_TEXT.trim() : DEFAULT_BOOST_MESSAGE;

            await BoostConfig.findOneAndUpdate(
                { guildId },
                {
                    $set: {
                        enabled: isEnabled,
                        channelId,
                        messageText
                    }
                },
                { upsert: true, returnDocument: 'after' }
            );

            res.redirect("/dashboard/boost?success=1");
        } catch (err) {
            logger.error("SERVER", "Error saving boost settings", err);
            res.status(500).send("Error saving boost settings");
        }
    });

    return router;
};
