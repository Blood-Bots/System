const express = require('express');
const { statsEmitter } = require('../../core/stats/statsTracking');
const UserStats = require('../../../models/users/UserStats');
const configProvider = require('../../core/configProvider');
const { pull } = require('../../core/bloodBridgeOutbox');
const { isValidDiscordId } = require('../middleware/security');
const { getOrCreateSecret } = require('../../../utils/core/secretStore');

module.exports = () => {
    const router = express.Router();

    router.get('/api/bridge/:bridgeKey/pull/:afterId', (req, res) => {
        const expected = process.env.BLOOD_API_KEY || process.env.BRIDGE_API_KEY || '';
        if (!expected || req.params.bridgeKey !== expected) return res.status(401).json({ ok: false, error: 'Unauthorized' });
        res.json({ ok: true, ...pull(req.params.afterId) });
    });

    function hasValidApiKey(req) {
        if (req.query.apiKey || req.query.key || req.query.api_key) return false;
        const apiKey = process.env.EXTERNAL_API_KEY || process.env.BLOOD_API_KEY || process.env.BRIDGE_API_KEY || getOrCreateSecret('EXTERNAL_API_KEY');
        if (!apiKey) return false;
        return req.get('x-api-key') === apiKey;
    }

    router.get('/api/external/users/:userId/messages', async (req, res) => {
        if (!hasValidApiKey(req)) {
            return res.status(401).json({ ok: false, error: 'Unauthorized' });
        }

        const { userId } = req.params;
        const guildId = req.query.guildId || configProvider.get('GUILD_ID');
        if (!isValidDiscordId(userId) || (guildId && !isValidDiscordId(String(guildId)))) {
            return res.status(400).json({ ok: false, error: 'Invalid Discord ID' });
        }

        try {
            const stats = await UserStats.findOne({ userId, guildId }).lean();
            return res.json({
                ok: true,
                userId,
                guildId,
                messages: stats?.messages || { total: 0, daily: 0, weekly: 0 },
                updatedAt: stats?.updatedAt || null,
            });
        } catch (error) {
            console.error('[Blood-Api] Failed to read current message stats', error);
            return res.status(500).json({ ok: false, error: 'Failed to fetch message stats' });
        }
    });

    router.get('/api/external/users/:userId/messages/stream', async (req, res) => {
        if (!hasValidApiKey(req)) {
            return res.status(401).json({ error: 'Unauthorized: Invalid API Key' });
        }

        const { userId } = req.params;
        const guildId = configProvider.get("GUILD_ID");

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        
        res.flushHeaders();

        const keepAlive = setInterval(() => {
            res.write(': ping\n\n');
        }, 30000);

        try {
            const stats = await UserStats.findOne({ userId, guildId }).lean();
            const initialData = stats?.messages || { total: 0, daily: 0, weekly: 0 };
            
            res.write(`data: ${JSON.stringify({
                type: 'initial',
                userId,
                messages: initialData
            })}\n\n`);
        } catch (err) {
            console.error('[SSE] Failed to fetch initial stats', err);
            res.write(`data: ${JSON.stringify({ error: 'Failed to fetch initial stats' })}\n\n`);
        }

        const onStatsUpdated = (data) => {
            if (data.userId === userId && data.guildId === guildId) {
                res.write(`data: ${JSON.stringify({
                    type: 'update',
                    userId: data.userId,
                    messages: data.messages
                })}\n\n`);
            }
        };

        statsEmitter.on('messageStatsUpdated', onStatsUpdated);

        req.on('close', () => {
            clearInterval(keepAlive);
            statsEmitter.off('messageStatsUpdated', onStatsUpdated);
        });
    });

    return router;
};
