const express = require('express');
const fs = require('fs');
const path = require('path');
const configProvider = require('../../core/configProvider');
const Settings = require('../../../models/guild/Settings');
const Welcome = require('../../../models/features/Welcome');
const { getCommonData, keyToPanelInit, clearCommonDataCache } = require('../middlewares');
const multer = require('multer');
const { imageFileFilter, createMulterLimits } = require('../middleware/security');
const { t: tr } = require('../../../utils/core/i18n');

const { initializeTicketPanel } = require('../../../utils/panels/ticketPanelManager');
const { initializeApplyPanel } = require('../../../utils/panels/applyPanelManager');
const { initializeAdsPanel } = require('../../../utils/panels/adsPanelManager');
const { initializeStaffPanel } = require('../../../utils/panels/staffPanelManager');
const { initializeResponsibilitiesPanel } = require('../../../utils/panels/responsibilitiesPanelManager');
const { initializeGirlApplyPanel } = require('../../../utils/panels/girlApplyPanelManager');
const { syncPrisonRolePermissions } = require('../../../utils/features/prisonManager');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, "..", "..", "..", "public", "uploads", "welcome");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const guildId = configProvider.get("GUILD_ID");
        cb(null, `welcome_${guildId}_${Date.now()}${path.extname(file.originalname)}`);
    }
});
const upload = multer({
    storage,
    limits: createMulterLimits({ maxFileSizeMB: 8, maxFiles: 1, maxFields: 40 }),
    fileFilter: imageFileFilter
});
const memoryUpload = multer({ 
    storage: multer.memoryStorage(), 
    limits: createMulterLimits({ maxFileSizeMB: 8, maxFiles: 1, maxFields: 40 }),
    fileFilter: imageFileFilter
});

function parseArrayValue(val) {
    if (Array.isArray(val)) return val.map(v => String(v).trim()).filter(Boolean);
    if (!val) return [];
    return String(val).split(',').map(v => String(v).trim()).filter(Boolean);
}

function hasValueChanged(oldVal, newVal, isArray = false) {
    if (isArray) {
        const oldArr = parseArrayValue(oldVal).join(',');
        const newArr = parseArrayValue(newVal).join(',');
        return oldArr !== newArr;
    }
    const oldStr = oldVal ? String(oldVal).trim() : '';
    const newStr = newVal ? String(newVal).trim() : '';
    return oldStr !== newStr;
}

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    const ROLE_TAB_MAP = {
        'basic-roles': 'basic-roles',
        'basic': 'basic-roles',
        'protection-roles': 'protection-roles',
        'protection': 'protection-roles',
        'staff-roles': 'staff-roles',
        'staff': 'staff-roles',
        'command-perms': 'command-perms',
        'commands': 'command-perms',
    };

    router.get(["/dashboard/roles", "/dashboard/roles/:tab"], checkAdminMiddleware, async (req, res) => {
        const activeTab = ROLE_TAB_MAP[req.params.tab] || 'basic-roles';
        const commonData = await getCommonData(client);
        const roleKeys = [
            "COMMAND_ROLE_IDS", "GLOBAL_BYPASS_ROLE_IDS", "AUTO_ROLE_IDS", 
            "TEXT_MUTED_ROLE_ID", "PRISON_ROLE_ID", "NICK_ROLE_ID",
            "BLACKLISTED_CHANNELS", "SUPPORT_ROLES", "APPLY_ROLES", 
            "STAFF_ROLES", "ADS_SUPPORT_ROLE_ID", "RESPONSIBILITIES_SUPPORT_ROLE_ID",
            "TICKET_MANAGEMENT_ROLE_ID", "TICKET_BLACKLIST_ROLE_ID", "RESIGN_ROLE_ID", "COME_ROLE_ID"
        ];
        
        const registry = configProvider.getRegistry();
        const rolesConfig = {};
        for (const key of roleKeys) {
            const cfg = registry[key];
            if (cfg && cfg.type === 'array') {
                rolesConfig[key] = configProvider.getArray(key);
            } else {
                rolesConfig[key] = configProvider.get(key);
            }
        }

        const { getAllCommandLimits } = require('../../moderation/commandUsageLimit');
        rolesConfig.COMMAND_USAGE_LIMITS = getAllCommandLimits();

        res.render("roles", { 
            user: req.user, 
            rolesConfig,
            activeTab,
            success: req.query.success === '1',
            ...commonData
        });
    });

    router.post("/dashboard/roles", checkAdminMiddleware, async (req, res) => {
        try {
            const updates = req.body;
            const commandRoleIds = {};
            const commandUsageLimits = {};
            const affectedSystems = new Set();
            const finalUpdates = {};
            
            for (const [key, value] of Object.entries(updates)) {
                if (key.startsWith("cmd_")) {
                    const cmdName = key.replace("cmd_", "");
                    commandRoleIds[cmdName] = value ? value.split(',').map(id => id.trim()) : [];
                } else if (key.startsWith("limit_")) {
                    const cmdName = key.replace("limit_", "").toLowerCase();
                    const parsed = parseInt(value, 10);
                    commandUsageLimits[cmdName] = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
                } else {
                    let parsedValue = value;
                    const arrayKeys = [
                        "GLOBAL_BYPASS_ROLE_IDS", "AUTO_ROLE_IDS", 
                        "BLACKLISTED_CHANNELS", "SUPPORT_ROLES", "APPLY_ROLES", "STAFF_ROLES",
                        "PRISON_ROLE_ID", "TEXT_MUTED_ROLE_ID", "TICKET_BLACKLIST_ROLE_ID",
                        "TICKET_MANAGEMENT_ROLE_ID", "ADS_SUPPORT_ROLE_ID", "RESPONSIBILITIES_SUPPORT_ROLE_ID",
                        "STAFF_MANAGEMENT_ROLE_ID", "ADS_MANAGEMENT_ROLE_ID", "GIRLS_APPLY_MANAGEMENT_ROLE_ID",
                        "APPLY_MANAGEMENT_ROLE_ID", "RESPONSIBILITIES_MANAGEMENT_ROLE_ID",
                        "RESIGN_ROLE_ID", "COME_ROLE_ID"
                    ];
                    
                    const isArrayKey = arrayKeys.includes(key);
                    if (isArrayKey) {
                        parsedValue = value ? value.split(',').filter(id => id.trim() !== "").map(id => id.trim()) : [];
                    }
                    
                    const oldValue = configProvider.get(key);
                    
                    if (hasValueChanged(oldValue, parsedValue, isArrayKey)) {
                        finalUpdates[key] = parsedValue;
                        if (keyToPanelInit[key]) affectedSystems.add(keyToPanelInit[key]);
                    }
                }
            }
            
            if (Object.keys(finalUpdates).length > 0) {
                await configProvider.bulkSet(finalUpdates);
                if (finalUpdates.DASHBOARD_LANG && ['ar', 'en'].includes(String(finalUpdates.DASHBOARD_LANG).toLowerCase())) {
                    const dl = String(finalUpdates.DASHBOARD_LANG).toLowerCase();
                    if (req.session) req.session.lang = dl;
                    res.cookie('dash_lang', dl, { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: false, sameSite: 'lax' });
                }
            }

            if (Object.keys(commandRoleIds).length > 0) {
                await configProvider.set("COMMAND_ROLE_IDS", commandRoleIds);
            }
            if (Object.keys(commandUsageLimits).length > 0) {
                await configProvider.set("COMMAND_USAGE_LIMITS", commandUsageLimits);
            }

            if (updates.PRISON_ROLE_ID) {
                const roleIds = updates.PRISON_ROLE_ID.split(',').filter(id => id.trim());
                if (roleIds.length > 0) {
                    syncPrisonRolePermissions(client, roleIds[0]).catch(err => console.error("[ROLES POST] Prison Sync Error:", err));
                }
            }
            
            Array.from(affectedSystems).forEach(initFn => {
                initFn(client).catch(err => console.error(`[SERVER] Error re-init from Roles:`, err));
            });
            
            res.redirect("/dashboard/roles?success=1");
        } catch (err) {
            console.error("[ROLES UPDATE ERROR]", err);
            if (req.xhr || req.headers.accept.includes('application/json')) {
                return res.status(500).json({ error: "Error updating roles" });
            }
            res.status(500).send("Error updating roles configuration");
        }
    });

    router.get("/dashboard/settings", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        
        const [allSettingsRaw, commonData] = await Promise.all([
            Settings.find({
                category: { $nin: ['general', 'tickets_panels', 'tickets_categories', 'tickets_closed', 'tickets_roles', 'roles'] },
                key: { $nin: ['PREFIX', 'GUILD_ID', 'WELCOME_CHANNEL_ID', 'AUTOMOD_BYPASS_ROLES', 'AI_CHANNEL_ID'] },
                $or: [{ guildId: guildId }, { guildId: { $exists: false } }, { guildId: null }]
            }).sort({ category: 1, key: 1 }).lean(),
            getCommonData(client)
        ]);

        const registry = configProvider.getRegistry();
        const settingsMap = new Map();
        allSettingsRaw.forEach(s => {
            if (!registry[s.key]) return;
            const existing = settingsMap.get(s.key);
            if (!existing || s.guildId === guildId) {
                settingsMap.set(s.key, s);
            }
        });

        const deduplicatedSettings = Array.from(settingsMap.values());

        const excludedCategories = ['general', 'tickets_panels', 'tickets_categories', 'tickets_closed', 'tickets_roles', 'roles'];
        
        for (const [key, config] of Object.entries(registry)) {
            if (excludedCategories.includes(config.category)) continue;
            if (['PREFIX', 'GUILD_ID', 'WELCOME_CHANNEL_ID', 'AUTOMOD_BYPASS_ROLES', 'AI_CHANNEL_ID'].includes(key)) continue;

            if (!settingsMap.has(key)) {
                deduplicatedSettings.push({
                    key: key,
                    category: config.category,
                    label: (res.locals.lang === 'en' && config.labelEn) ? config.labelEn : config.label,
                    value: configProvider.get(key)
                });
            }
        }

        deduplicatedSettings.sort((a, b) => {
            if (a.category !== b.category) return (a.category || "").localeCompare(b.category || "");
            return (a.key || "").localeCompare(b.key || "");
        });

        let botUser = null;
        if (client.user) {
            try { await client.user.fetch(); } catch (e) {}
            botUser = {
                id: client.user.id,
                username: client.user.username,
                tag: client.user.tag,
                avatar: client.user.displayAvatarURL({ size: 512, forceStatic: false }),
                banner: typeof client.user.bannerURL === 'function' ? client.user.bannerURL({ size: 1024, forceStatic: false }) : null,
            };
        }

        res.render("settings", { 
            user: req.user,
            botUser,
            settings: deduplicatedSettings,
            success: req.query.success === '1',
            ...commonData
        });
    });

    router.post("/dashboard/settings", checkAdminMiddleware, async (req, res) => {
        try {
            const updates = req.body;
            const channelIdKeys = [
                'PANEL_CHANNEL_ID', 'APPLY_PANEL_CHANNEL_ID', 'ADS_PANEL_CHANNEL_ID', 
                'STAFF_PANEL_CHANNEL_ID', 'RESPONSIBILITIES_PANEL_CHANNEL_ID', 
                'GIRLS_APPLY_PANEL_CHANNEL_ID', 'BEGINNING_PANEL_CHANNEL_ID'
            ];
            const oldChannelValues = {};
            for (const key of channelIdKeys) {
                oldChannelValues[key] = configProvider.get(key);
            }

            const affectedSystems = new Set();

            const finalUpdates = {};
            for (const [key, value] of Object.entries(updates)) {
                let parsedValue = value;
                if (typeof value === 'string' && (value.startsWith('[') || value.startsWith('{'))) {
                    try { parsedValue = JSON.parse(value); } catch(e) {}
                }
                
                const oldValue = configProvider.get(key);
                let changed = false;

                if (Array.isArray(parsedValue) || Array.isArray(oldValue)) {
                    changed = hasValueChanged(oldValue, parsedValue, true);
                } else if (typeof parsedValue === 'object' || typeof oldValue === 'object') {
                    changed = JSON.stringify(parsedValue) !== JSON.stringify(oldValue);
                } else {
                    changed = hasValueChanged(oldValue, parsedValue, false);
                }
                
                if (changed) {
                    finalUpdates[key] = parsedValue;
                    if (keyToPanelInit[key]) affectedSystems.add(keyToPanelInit[key]);
                }
            }
            if (Object.keys(finalUpdates).length > 0) {
                await configProvider.bulkSet(finalUpdates);
                if (finalUpdates.DASHBOARD_LANG && ['ar', 'en'].includes(String(finalUpdates.DASHBOARD_LANG).toLowerCase())) {
                    const dl = String(finalUpdates.DASHBOARD_LANG).toLowerCase();
                    if (req.session) req.session.lang = dl;
                    res.cookie('dash_lang', dl, { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: false, sameSite: 'lax' });
                }
            }

            Array.from(affectedSystems).forEach(initFn => {
                let oldId = null;
                if (initFn === initializeTicketPanel) oldId = oldChannelValues['PANEL_CHANNEL_ID'];
                else if (initFn === initializeApplyPanel) oldId = oldChannelValues['APPLY_PANEL_CHANNEL_ID'];
                else if (initFn === initializeAdsPanel) oldId = oldChannelValues['ADS_PANEL_CHANNEL_ID'];
                else if (initFn === initializeStaffPanel) oldId = oldChannelValues['STAFF_PANEL_CHANNEL_ID'];
                else if (initFn === initializeResponsibilitiesPanel) oldId = oldChannelValues['RESPONSIBILITIES_PANEL_CHANNEL_ID'];
                else if (initFn === initializeGirlApplyPanel) oldId = oldChannelValues['GIRLS_APPLY_PANEL_CHANNEL_ID'];
                else if (initFn === initializeBeginningPanel) oldId = oldChannelValues['BEGINNING_PANEL_CHANNEL_ID'];

                initFn(client, oldId).catch(err => console.error(`[SERVER] Error re-init:`, err));
            });

            res.redirect("/dashboard/settings?success=1");
        } catch (err) {
            console.error("[SETTINGS UPDATE ERROR]", err);
            if (req.xhr || req.headers.accept.includes('application/json')) {
                return res.status(500).json({ error: "Error updating settings" });
            }
            res.status(500).send("Error updating settings");
        }
    });

    router.post("/dashboard/settings/avatar", checkAdminMiddleware, memoryUpload.single("avatar"), async (req, res) => {
        const lang = res.locals.lang || 'ar';
        try {
            if (!req.file) {
                return res.status(400).json({ error: tr("dash_routes.settings_no_avatar", lang) });
            }
            if (!req.file.mimetype || !req.file.mimetype.startsWith("image/")) {
                return res.status(400).json({ error: tr("dash_routes.settings_invalid_image", lang) });
            }

            await client.user.setAvatar(req.file.buffer);
            const newAvatarUrl = client.user.displayAvatarURL({ size: 512, forceStatic: false });
            return res.json({ 
                success: true, 
                message: tr("dash_routes.settings_avatar_ok", lang), 
                url: newAvatarUrl 
            });
        } catch (err) {
            console.error("[SETTINGS] Avatar Update Error:", err);
            let msg = tr("dash_routes.settings_avatar_err", lang);
            if (err.message?.includes("RATE_LIMIT") || err.code === 50035 || err.status === 429) {
                msg = tr("dash_routes.settings_avatar_ratelimit", lang);
            } else if (err.message) {
                msg = tr("dash_routes.settings_discord_err", lang, { err: err.message });
            }
            return res.status(500).json({ error: msg });
        }
    });

    router.post("/dashboard/settings/banner", checkAdminMiddleware, memoryUpload.single("banner"), async (req, res) => {
        const lang = res.locals.lang || 'ar';
        try {
            if (!req.file) {
                return res.status(400).json({ error: tr("dash_routes.settings_no_banner", lang) });
            }
            if (!req.file.mimetype || !req.file.mimetype.startsWith("image/")) {
                return res.status(400).json({ error: tr("dash_routes.settings_invalid_image", lang) });
            }

            await client.user.setBanner(req.file.buffer);
            const newBannerUrl = typeof client.user.bannerURL === 'function' ? client.user.bannerURL({ size: 1024, forceStatic: false }) : null;
            return res.json({ 
                success: true, 
                message: tr("dash_routes.settings_banner_ok", lang), 
                url: newBannerUrl 
            });
        } catch (err) {
            console.error("[SETTINGS] Banner Update Error:", err);
            let msg = tr("dash_routes.settings_banner_err", lang);
            if (err.message?.includes("RATE_LIMIT") || err.code === 50035 || err.status === 429) {
                msg = tr("dash_routes.settings_banner_ratelimit", lang);
            } else if (err.message?.includes("Banner") || err.code === 50035) {
                msg = tr("dash_routes.settings_banner_ineligible", lang);
            } else if (err.message) {
                msg = tr("dash_routes.settings_discord_err", lang, { err: err.message });
            }
            return res.status(500).json({ error: msg });
        }
    });

    router.get("/dashboard/tickets", checkAdminMiddleware, async (req, res) => {
        try {
            const Ticket = require('../../../models/tickets/Ticket');
            const StaffTicket = require('../../../models/tickets/StaffTicket');
            const ApplyTicket = require('../../../models/tickets/ApplyTicket');
            const AdsTicket = require('../../../models/tickets/AdsTicket');
            const GirlsApplyTicket = require('../../../models/tickets/GirlsApplyTicket');
            const ResponsibilitiesTicket = require('../../../models/tickets/ResponsibilitiesTicket');
            const StaffRating = require('../../../models/tickets/StaffRating');
            const TicketStats = require('../../../models/tickets/TicketStats');

            const [allSettings, commonData, rawOpenTickets, staffRatingsAgg, overallRatingAgg, responseTimeAgg, resolvedTodayCount] = await Promise.all([
                Settings.find({ 
                    category: { $in: ['tickets_panels', 'tickets_categories', 'tickets_closed', 'tickets_roles'] },
                    key: { $ne: 'BEGINNING_PANEL_CHANNEL_ID' }
                }).sort({ category: 1, key: 1 }).lean(),
                getCommonData(client),
                Promise.all([
                    Ticket.find({ closed: { $ne: true } }).lean(),
                    StaffTicket.find({ closed: { $ne: true } }).lean(),
                    ApplyTicket.find({ closed: { $ne: true } }).lean(),
                    AdsTicket.find({ closed: { $ne: true } }).lean(),
                    GirlsApplyTicket.find({ closed: { $ne: true } }).lean(),
                    ResponsibilitiesTicket.find({ closed: { $ne: true } }).lean(),
                ]).catch(() => [[], [], [], [], [], []]),
                StaffRating.aggregate([
                    {
                        $group: {
                            _id: "$staffId",
                            staffName: { $first: "$staffName" },
                            avgRating: { $avg: "$rating" },
                            totalRatings: { $sum: 1 },
                            lastFeedback: { $last: "$feedback" }
                        }
                    },
                    { $sort: { avgRating: -1, totalRatings: -1 } },
                    { $limit: 10 }
                ]).catch(() => []),
                StaffRating.aggregate([
                    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } }
                ]).catch(() => []),
                TicketStats.aggregate([
                    { $match: { firstResponseTimeSeconds: { $ne: null } } },
                    { $group: { _id: null, avgResponse: { $avg: "$firstResponseTimeSeconds" }, count: { $sum: 1 } } }
                ]).catch(() => []),
                TicketStats.countDocuments({ closedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }).catch(() => 0)
            ]);

            const allOpen = (rawOpenTickets || []).flat().filter(Boolean);
            const enrichedOpenTickets = [];
            const now = Date.now();

            for (const t of allOpen) {
                if (!t.channelId) continue;
                const ch = client.channels.cache.get(t.channelId);
                if (!ch) {
                    Ticket.updateOne({ channelId: t.channelId }, { $set: { closed: true } }).catch(() => {});
                    StaffTicket.updateOne({ channelId: t.channelId }, { $set: { closed: true } }).catch(() => {});
                    ApplyTicket.updateOne({ channelId: t.channelId }, { $set: { closed: true } }).catch(() => {});
                    AdsTicket.updateOne({ channelId: t.channelId }, { $set: { closed: true } }).catch(() => {});
                    GirlsApplyTicket.updateOne({ channelId: t.channelId }, { $set: { closed: true } }).catch(() => {});
                    ResponsibilitiesTicket.updateOne({ channelId: t.channelId }, { $set: { closed: true } }).catch(() => {});
                    continue;
                }
                let channelName = ch.name || (t.channelName || `ticket-${t.number || 'unknown'}`);
                let lastMsgTime = ch.lastMessage?.createdTimestamp || ch.createdTimestamp || now;
                let inactiveMinutes = Math.max(0, Math.round((now - lastMsgTime) / 60000));
                
                let status = 'active';
                if (inactiveMinutes >= 25) status = 'critical';
                else if (inactiveMinutes >= 15) status = 'warning';

                const memberObj = client.users.cache.get(t.userId);
                const claimedObj = t.claimedBy ? client.users.cache.get(t.claimedBy) : null;

                enrichedOpenTickets.push({
                    channelId: t.channelId,
                    number: t.number || 0,
                    type: t.ticketType || t.applyType || tr('dash_routes.tickets_default_type', res.locals.lang || 'ar'),
                    channelName,
                    userId: t.userId,
                    userName: memberObj ? memberObj.username : t.userId,
                    userAvatar: memberObj ? memberObj.displayAvatarURL({ size: 64 }) : null,
                    claimedBy: t.claimedBy || null,
                    claimedName: claimedObj ? claimedObj.username : (t.claimedBy ? tr('dash_routes.tickets_staff', res.locals.lang || 'ar') : tr('dash_routes.tickets_unclaimed', res.locals.lang || 'ar')),
                    claimedAvatar: claimedObj ? claimedObj.displayAvatarURL({ size: 64 }) : null,
                    createdAt: t.createdAt ? new Date(t.createdAt) : new Date(),
                    inactiveMinutes,
                    status,
                    renamed: !!t.renamed
                });
            }

            enrichedOpenTickets.sort((a, b) => b.inactiveMinutes - a.inactiveMinutes);

            const overallAvgRating = overallRatingAgg && overallRatingAgg[0] ? overallRatingAgg[0].avg.toFixed(1) : "5.0";
            const totalRatingsCount = overallRatingAgg && overallRatingAgg[0] ? overallRatingAgg[0].count : 0;
            const avgResponseSeconds = responseTimeAgg && responseTimeAgg[0] ? Math.round(responseTimeAgg[0].avgResponse) : 0;

            res.render("tickets", { 
                user: req.user,
                settings: allSettings,
                success: req.query.success === '1',
                openTickets: enrichedOpenTickets,
                staffRatings: staffRatingsAgg || [],
                metrics: {
                    openCount: enrichedOpenTickets.length,
                    avgRating: overallAvgRating,
                    totalRatings: totalRatingsCount,
                    avgResponseSeconds: avgResponseSeconds,
                    resolvedToday: resolvedTodayCount
                },
                ...commonData
            });
        } catch (err) {
            console.error("[DASHBOARD TICKETS GET ERROR]", err);
            res.status(500).send("Error loading tickets dashboard");
        }
    });

    router.post("/dashboard/tickets/close/:channelId", checkAdminMiddleware, async (req, res) => {
        const lang = res.locals.lang || 'ar';
        try {
            const channelId = req.params.channelId;
            const { autoCloseAndDeleteTicket, cleanupTicketDb } = require('../../../systems/tickets/core/actions/ticketAutoClose');
            const { getTicketData } = require('../../../systems/tickets/ticketSystem');

            const channel = await client.channels.fetch(channelId).catch(() => null);
            if (!channel) {
                await cleanupTicketDb(channelId);
                return res.json({ success: true, message: tr("dash_routes.tickets_cleaned", lang) });
            }

            const ticket = await getTicketData(channel);
            if (!ticket) {
                await channel.delete().catch(() => {});
                return res.json({ success: true, message: tr("dash_routes.tickets_channel_deleted", lang) });
            }

            const closerName = req.user ? req.user.username : tr('dash_routes.tickets_dashboard_user', lang);
            await autoCloseAndDeleteTicket(channel, ticket, tr('dash_routes.tickets_manual_close_reason', lang, { user: closerName }), null);
            return res.json({ success: true, message: tr("dash_routes.tickets_closed_ok", lang) });
        } catch (err) {
            console.error("[DASHBOARD TICKET CLOSE ERROR]", err);
            return res.status(500).json({ error: tr("dash_routes.tickets_close_err", lang) });
        }
    });

    router.post("/dashboard/tickets", checkAdminMiddleware, async (req, res) => {
        try {
            const updates = req.body;
            const inactivityKeys = [
                'TICKET_INACTIVITY_CLOSE',
                'STAFF_INACTIVITY_CLOSE',
                'ADS_INACTIVITY_CLOSE',
                'GIRLS_APPLY_INACTIVITY_CLOSE',
                'APPLY_INACTIVITY_CLOSE',
                'RESPONSIBILITIES_INACTIVITY_CLOSE'
            ];
            for (const key of inactivityKeys) {
                if (!updates[key]) {
                    updates[key] = "false";
                }
            }
            const channelIdKeys = [
                'PANEL_CHANNEL_ID', 'APPLY_PANEL_CHANNEL_ID', 'ADS_PANEL_CHANNEL_ID', 
                'STAFF_PANEL_CHANNEL_ID', 'RESPONSIBILITIES_PANEL_CHANNEL_ID', 
                'GIRLS_APPLY_PANEL_CHANNEL_ID'
            ];
            const oldChannelValues = {};
            for (const key of channelIdKeys) {
                oldChannelValues[key] = configProvider.get(key);
            }

            const affectedSystems = new Set();
            const finalUpdates = {};
            for (const [key, value] of Object.entries(updates)) {
                let finalValue = value;
                if (Array.isArray(value)) {
                    finalValue = value.join(",");
                }
                
                const oldValue = configProvider.get(key);
                
                const isArray = Array.isArray(oldValue) || Array.isArray(value) || String(value).includes(',');
                
                if (hasValueChanged(oldValue, finalValue, isArray)) {
                    finalUpdates[key] = finalValue;
                    if (keyToPanelInit[key]) affectedSystems.add(keyToPanelInit[key]);
                }
            }

            if (Object.keys(finalUpdates).length > 0) {
                await configProvider.bulkSet(finalUpdates);
                if (finalUpdates.DASHBOARD_LANG && ['ar', 'en'].includes(String(finalUpdates.DASHBOARD_LANG).toLowerCase())) {
                    const dl = String(finalUpdates.DASHBOARD_LANG).toLowerCase();
                    if (req.session) req.session.lang = dl;
                    res.cookie('dash_lang', dl, { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: false, sameSite: 'lax' });
                }
            }

            Array.from(affectedSystems).forEach(initFn => {
                let oldId = null;
                if (initFn === initializeTicketPanel) oldId = oldChannelValues['PANEL_CHANNEL_ID'];
                else if (initFn === initializeApplyPanel) oldId = oldChannelValues['APPLY_PANEL_CHANNEL_ID'];
                else if (initFn === initializeAdsPanel) oldId = oldChannelValues['ADS_PANEL_CHANNEL_ID'];
                else if (initFn === initializeStaffPanel) oldId = oldChannelValues['STAFF_PANEL_CHANNEL_ID'];
                else if (initFn === initializeResponsibilitiesPanel) oldId = oldChannelValues['RESPONSIBILITIES_PANEL_CHANNEL_ID'];
                else if (initFn === initializeGirlApplyPanel) oldId = oldChannelValues['GIRLS_APPLY_PANEL_CHANNEL_ID'];

                initFn(client, oldId).catch(err => console.error(`[SERVER] Error re-init:`, err));
            });

            res.redirect("/dashboard/tickets?success=1");
        } catch (err) {
            console.error("[TICKETS UPDATE ERROR]", err);
            if (req.xhr || req.headers.accept.includes('application/json')) {
                return res.status(500).json({ error: "Error updating tickets" });
            }
            res.status(500).send("Error updating tickets configuration");
        }
    });



    router.get("/dashboard/welcome", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        let [welcome, commonData] = await Promise.all([
            Welcome.findOne({ guildId }).lean(),
            getCommonData(client)
        ]);
        if (!welcome) {
            welcome = await Welcome.create({ guildId });
        }
        res.render("welcome", {
            user: req.user,
            welcome,
            success: req.query.success === '1',
            ...commonData
        });
    });

    router.post("/dashboard/welcome", checkAdminMiddleware, upload.single('backgroundImage'), async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const { channelId, message, avatarX, avatarY, avatarSize, isEnabled } = req.body;
            
            const updateData = {
                channelId,
                message,
                avatarX: parseInt(avatarX),
                avatarY: parseInt(avatarY),
                avatarSize: parseInt(avatarSize),
                isEnabled: isEnabled === 'on'
            };

            if (req.file) {
                const oldWelcome = await Welcome.findOne({ guildId });
                if (oldWelcome && oldWelcome.backgroundImage) {
                    const oldPath = path.join(__dirname, "..", "..", "..", "public", oldWelcome.backgroundImage);
                    if (fs.existsSync(oldPath)) {
                        fs.unlink(oldPath, (err) => {
                            if (err) console.error(`[SERVER] Error deleting old welcome image:`, err);
                        });
                    }
                }
                const { uploadToCloudinary } = require('../../../utils/core/cloudinaryUpload');
                const cloudUrl = await uploadToCloudinary(req.file.path, 'blood_system/welcome', `welcome_${guildId}`).catch(() => null);
                updateData.backgroundImage = cloudUrl || `/uploads/welcome/${req.file.filename}`;
            }

            await Welcome.findOneAndUpdate({ guildId }, updateData, { upsert: true });
            res.redirect("/dashboard/welcome?success=1");
        } catch (err) {
            console.error("[WELCOME UPDATE ERROR]", err);
            res.status(500).send("Error updating welcome configuration");
        }
    });

    return router;
};
