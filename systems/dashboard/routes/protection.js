const express = require('express');
const configProvider = require('../../core/configProvider');
const ProtectionEnable = require('../../../models/protection/ProtectionEnable');
const GuildPunishConfig = require('../../../models/protection/GuildPunishConfig');
const Whitelist = require('../../../models/protection/Whitelist');
const FirewallLog = require('../../../models/protection/FirewallLog');
const AntiRaidConfig = require('../../../models/protection/AntiRaidConfig');
const { setProtectionStateCache, clearWhitelistCache, clearProtectionCache, isWhitelisted, isProtectionEnabled } = require('../../protection/guard');
const { clearAntiRaidConfigCache } = require('../../protection/antiraid/antiRaidEngine');
const { getCommonData } = require('../middlewares');
const { t } = require('../../../utils/core/i18n');
const { protectionOptions, allProtectionValues, getSelectedProtections } = require('../../protection/utils/protectionOptions');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();
    const getGuildId = () => configProvider.get("GUILD_ID") || (client.guilds.cache.first() ? client.guilds.cache.first().id : null);

    const checkProtectionAccess = async (req, res, next) => {
        if (!req.isAuthenticated()) return res.redirect("/login");

        try {
            const guildId = getGuildId();
            const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);

            if (!guild) return res.status(500).send("Guild not found in bot cache.");

            const userId = req.user.id;

            if (userId === guild.ownerId) {
                return next();
            }

            const isUserWhitelisted = await isWhitelisted(guild, userId, "full-protection");

            if (!isUserWhitelisted) {
                if (req.originalUrl && req.originalUrl.startsWith("/api/")) {
                    return res.status(403).json({ error: "Access denied: Whitelist required for Security system." });
                }
                const commonData = await getCommonData(client);
                return res.status(403).render("access-denied", {
                    ...commonData,
                    errorMessage: t("dash_routes.protection_whitelist_only", res.locals.lang || "ar")
                });
            }

            next();
        } catch (err) {
            console.error("[SECURITY ACCESS CHECK ERROR]", err);
            res.status(500).send("Internal Server Error");
        }
    };

    router.get("/dashboard/protection", checkProtectionAccess, async (req, res) => {
        try {
            const guildId = getGuildId();
            const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);

            const [
                enables,
                punishConfigs,
                whitelistEntries,
                firewallLogs,
                fetchedAntiRaidConfig,
                commonData
            ] = await Promise.all([
                ProtectionEnable.find({ guild_id: guildId }).lean(),
                GuildPunishConfig.find({ guild_id: guildId }).lean(),
                Whitelist.find({ guild_id: guildId, enabled: true }).lean(),
                FirewallLog.find({ guild_id: guildId }).sort({ created_at: -1 }).limit(50).lean(),
                AntiRaidConfig.findOne({ guild_id: guildId }).lean(),
                getCommonData(client)
            ]);

            const enableMap = {};
            for (const opt of protectionOptions) {
                enableMap[opt.value] = await isProtectionEnabled(guildId, opt.value);
            }

            const punishMap = {};
            for (const item of punishConfigs) {
                punishMap[item.protection_type] = {
                    limit: item.violation_limit,
                    action: item.action
                };
            }

            const antiRaidConfig = fetchedAntiRaidConfig || {
                enabled: false,
                max_account_age: '3months',
                join_threshold: 15,
                window_seconds: 5,
                action: 'none',
                disable_welcome: true,
                alert_channel_id: null,
                start_message: "@admins\nA raid has been started and the bot started to take action ....",
                end_message: "Raid has ended, Raided Users: [users]"
            };

            const roles = guild ? guild.roles.cache.map(r => ({ id: r.id, name: r.name, color: r.hexColor })) : [];

            const enrichedWhitelist = await enrichWhitelistEntries(guild, client, whitelistEntries);

            res.render("protection", {
                user: req.user,
                enableMap,
                punishMap,
                whitelistEntries: enrichedWhitelist,
                firewallLogs,
                antiRaidConfig,
                protectionOptions,
                roles,
                guild,
                active: "protection",
                ...commonData
            });
        } catch (err) {
            console.error("[DASHBOARD] Protection page error:", err);
            res.status(500).redirect("/dashboard");
        }
    });

    router.post("/api/protection/toggle", checkProtectionAccess, async (req, res) => {
        try {
            const { protectionType, enabled } = req.body;
            const guildId = getGuildId();

            if (!protectionType) return res.status(400).json({ error: "Missing protectionType" });

            const targets = getSelectedProtections(protectionType);
            for (const target of targets) {
                await ProtectionEnable.findOneAndUpdate(
                    { guild_id: guildId, protection_type: target },
                    { enabled: Boolean(enabled) },
                    { upsert: true, returnDocument: 'after' }
                );
            }

            clearProtectionCache();
            res.json({ success: true, protectionType, enabled: Boolean(enabled) });

        } catch (err) {
            res.status(500).json({ error: "Failed to toggle protection" });
        }
    });

    router.post("/api/protection/toggle-all", checkProtectionAccess, async (req, res) => {
        try {
            const { enabled } = req.body;
            const guildId = getGuildId();

            const parentKeys = ["full-protection", "protection-roles", "protection-channles", "protection-categories", "protection-webhooks", "protection-emojis", "protection-stickers", "protection-guild"];
            const allTypesToToggle = [...new Set([...allProtectionValues, ...parentKeys])];

            for (const type of allTypesToToggle) {
                await ProtectionEnable.findOneAndUpdate(
                    { guild_id: guildId, protection_type: type },
                    { enabled: Boolean(enabled) },
                    { upsert: true, returnDocument: 'after' }
                );
            }

            clearProtectionCache();
            res.json({ success: true, enabled: Boolean(enabled) });

        } catch (err) {
            res.status(500).json({ error: "Failed to toggle all protections" });
        }
    });

    router.post("/api/protection/punish-config", checkProtectionAccess, async (req, res) => {
        try {
            const { protectionType, limit, action } = req.body;
            const guildId = getGuildId();

            if (!protectionType) return res.status(400).json({ error: "Missing protectionType" });

            await GuildPunishConfig.findOneAndUpdate(
                { guild_id: guildId, protection_type: protectionType },
                { 
                    violation_limit: parseInt(limit, 10) || 5,
                    action: ['ban', 'kick', 'removeRoles'].includes(action) ? action : 'ban'
                },
                { upsert: true, returnDocument: 'after' }
            );

            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ error: "Failed to update punishment config" });
        }
    });

    router.post("/api/protection/whitelist/add", checkProtectionAccess, async (req, res) => {
        try {
            const { entityId, entityIds, entityType, protectionType } = req.body;
            const guildId = getGuildId();

            const idsToAdd = Array.isArray(entityIds) && entityIds.length > 0
                ? entityIds
                : (entityId ? [entityId] : []);

            if (idsToAdd.length === 0 || !entityType || !protectionType) {
                return res.status(400).json({ error: "Missing required fields" });
            }

            const types = protectionType === "full-protection" ? ["all"] : [protectionType];

            for (const id of idsToAdd) {
                for (const type of types) {
                    await Whitelist.findOneAndUpdate(
                        { guild_id: guildId, entity_id: id, entity_type: entityType, protection_type: type },
                        { enabled: true },
                        { upsert: true, returnDocument: 'after' }
                    );
                }
            }

            clearWhitelistCache();
            res.json({ success: true });
        } catch (err) {
            console.error("[WHITELIST ADD ERROR]", err);
            res.status(500).json({ error: "Failed to add whitelist entry" });
        }
    });

    router.post("/api/protection/whitelist/delete", checkProtectionAccess, async (req, res) => {
        try {
            const { id } = req.body;
            await Whitelist.findByIdAndDelete(id);
            clearWhitelistCache();
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ error: "Failed to delete whitelist entry" });
        }
    });

    async function enrichWhitelistEntries(guild, client, whitelistEntries) {
        if (!guild && client) {
            const guildId = configProvider.get("GUILD_ID") || (client.guilds.cache.first() ? client.guilds.cache.first().id : null);
            if (guildId) {
                guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
            }
        }

        return await Promise.all(whitelistEntries.map(async (entry) => {
            let name = entry.entity_id;
            let avatar = null;
            let color = null;

            if (entry.entity_type === 'role') {
                let role = guild ? guild.roles.cache.get(entry.entity_id) : null;
                if (!role && guild && guild.roles.fetch) {
                    role = await guild.roles.fetch(entry.entity_id).catch(() => null);
                }
                if (role) {
                    name = role.name;
                    color = role.hexColor;
                }
            } else if (entry.entity_type === 'user') {
                try {
                    let member = guild ? (guild.members.cache.get(entry.entity_id) || await guild.members.fetch(entry.entity_id).catch(() => null)) : null;
                    if (member) {
                        name = member.displayName || member.user.globalName || member.user.username;
                        avatar = member.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true });
                    } else if (client) {
                        const user = client.users.cache.get(entry.entity_id) || await client.users.fetch(entry.entity_id).catch(() => null);
                        if (user) {
                            name = user.globalName || user.username;
                            avatar = user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: true });
                        }
                    }
                } catch (e) {
                    console.error("[WHITELIST ENRICH ERROR]", e);
                }
            }

            return {
                ...entry,
                name,
                avatar,
                color
            };
        }));
    }

    router.get("/api/protection/whitelist", checkProtectionAccess, async (req, res) => {
        try {
            const guildId = getGuildId();
            const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
            const rawEntries = await Whitelist.find({ guild_id: guildId, enabled: true }).lean();
            const whitelistEntries = await enrichWhitelistEntries(guild, client, rawEntries);
            res.json({ success: true, whitelistEntries });
        } catch (err) {
            res.status(500).json({ error: "Failed to fetch whitelist entries" });
        }
    });

    router.post("/api/protection/antiraid", checkProtectionAccess, async (req, res) => {
        try {
            const guildId = getGuildId();
            const {
                enabled,
                max_account_age,
                join_threshold,
                window_seconds,
                action,
                disable_welcome,
                alert_channel_id,
                start_message,
                end_message
            } = req.body;

            const updated = await AntiRaidConfig.findOneAndUpdate(
                { guild_id: guildId },
                {
                    enabled: Boolean(enabled),
                    max_account_age: max_account_age || '3months',
                    join_threshold: parseInt(join_threshold, 10) || 15,
                    window_seconds: parseInt(window_seconds, 10) || 5,
                    action: ['none', 'ban', 'mute'].includes(action) ? action : 'none',
                    disable_welcome: Boolean(disable_welcome),
                    alert_channel_id: alert_channel_id || null,
                    start_message: start_message || "@admins\nA raid has been started and the bot started to take action ....",
                    end_message: end_message || "Raid has ended, Raided Users: [users]"
                },
                { upsert: true, returnDocument: 'after' }
            );

            clearAntiRaidConfigCache(guildId);
            res.json({ success: true, config: updated });
        } catch (err) {
            console.error("[ANTI-RAID API ERROR]", err);
            res.status(500).json({ error: "Failed to update Anti-Raid configuration" });
        }
    });

    router.get("/api/protection/logs", checkProtectionAccess, async (req, res) => {
        try {
            const guildId = getGuildId();
            const logs = await FirewallLog.find({ guild_id: guildId })
                .sort({ created_at: -1 })
                .limit(50)
                .lean();

            res.json({ success: true, logs });
        } catch (err) {
            console.error("Failed to fetch firewall logs:", err);
            res.status(500).json({ error: "Failed to fetch firewall logs" });
        }
    });

    return router;
};
