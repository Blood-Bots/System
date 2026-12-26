const configProvider = require('../core/configProvider');
const GuildAnalytics = require('../../models/guild/GuildAnalytics');
const { getAnalyticDay } = require('../../utils/features/analyticsHelper');

const { initializeTicketPanel } = require('../../utils/panels/ticketPanelManager');
const { initializeApplyPanel } = require('../../utils/panels/applyPanelManager');
const { initializeAdsPanel } = require('../../utils/panels/adsPanelManager');
const { initializeStaffPanel } = require('../../utils/panels/staffPanelManager');
const { initializeResponsibilitiesPanel } = require('../../utils/panels/responsibilitiesPanelManager');
const { initializeGirlApplyPanel } = require('../../utils/panels/girlApplyPanelManager');

const keyToPanelInit = {
  PANEL_CHANNEL_ID: initializeTicketPanel,
  CATEGORY_ID: initializeTicketPanel,
  CLOSED_TICKETS_CATEGORY_ID: initializeTicketPanel,
  SUPPORT_ROLES: initializeTicketPanel,
  TICKET_BLACKLIST_ROLE_ID: initializeTicketPanel,
  TICKET_MANAGEMENT_ROLE_ID: initializeTicketPanel,
  SUPPORT_LOG_CHANNEL_ID: initializeTicketPanel,
  
  APPLY_PANEL_CHANNEL_ID: initializeApplyPanel,
  APPLY_CATEGORY_ID: initializeApplyPanel,
  APPLY_CLOSED_CATEGORY_ID: initializeApplyPanel,
  APPLY_ROLES: initializeApplyPanel,
  APPLY_MANAGEMENT_ROLE_ID: initializeApplyPanel,
  APPLY_BLACKLIST_ROLE_ID: initializeApplyPanel,
  APPLY_LOG_CHANNEL_ID: initializeApplyPanel,

  ADS_PANEL_CHANNEL_ID: initializeAdsPanel,
  ADS_CATEGORY_ID: initializeAdsPanel,
  ADS_CLOSED_CATEGORY_ID: initializeAdsPanel,
  ADS_SUPPORT_ROLE_ID: initializeAdsPanel,
  ADS_MANAGEMENT_ROLE_ID: initializeAdsPanel,
  ADS_LOG_CHANNEL_ID: initializeAdsPanel,

  STAFF_PANEL_CHANNEL_ID: initializeStaffPanel,
  STAFF_CATEGORY_ID: initializeStaffPanel,
  STAFF_CLOSED_CATEGORY_ID: initializeStaffPanel,
  STAFF_ROLES: initializeStaffPanel,
  STAFF_MANAGEMENT_ROLE_ID: initializeStaffPanel,
  STAFF_LOG_CHANNEL_ID: initializeStaffPanel,

  RESPONSIBILITIES_PANEL_CHANNEL_ID: initializeResponsibilitiesPanel,
  RESPONSIBILITIES_CATEGORY_ID: initializeResponsibilitiesPanel,
  RESPONSIBILITIES_CLOSED_CATEGORY_ID: initializeResponsibilitiesPanel,
  RESPONSIBILITIES_SUPPORT_ROLE_ID: initializeResponsibilitiesPanel,
  RESPONSIBILITIES_MANAGEMENT_ROLE_ID: initializeResponsibilitiesPanel,
  RESPONSIBILITIES_LOG_CHANNEL_ID: initializeResponsibilitiesPanel,

  GIRLS_APPLY_PANEL_CHANNEL_ID: initializeGirlApplyPanel,
  GIRLS_APPLY_CATEGORY_ID: initializeGirlApplyPanel,
  GIRLS_APPLY_CLOSED_CATEGORY_ID: initializeGirlApplyPanel,
  GIRLS_APPLICATION_ROLE_ID: initializeGirlApplyPanel,
  GIRLS_APPLY_MANAGEMENT_ROLE_ID: initializeGirlApplyPanel,
  GIRLS_APPLY_LOG_CHANNEL_ID: initializeGirlApplyPanel
};

const adminStatusCache = new Map();
const ADMIN_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const checkAdmin = (client) => async (req, res, next) => {
    if (!req.isAuthenticated()) return res.redirect("/login");

    const userId = req.user.id;
    const cachedAdmin = adminStatusCache.get(userId);
    if (cachedAdmin && cachedAdmin.expiresAt > Date.now()) {
        if (cachedAdmin.isAdmin) return next();
        return res.status(403).render("access-denied");
    }

    try {
        const guildId = configProvider.get("GUILD_ID");
        const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
        if (!guild) return res.status(500).send("Guild not found in bot cache.");

        const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
        const isAdmin = Boolean(member && member.permissions.has("Administrator"));
        
        adminStatusCache.set(userId, {
            isAdmin,
            expiresAt: Date.now() + ADMIN_CACHE_TTL
        });

        if (!isAdmin) {
            return res.status(403).render("access-denied");
        }
        next();
    } catch (err) {
        console.error("[SERVER AUTH ERROR]", err);
        res.status(500).send("Internal Server Error");
    }
};

async function getAnalyticsData(guildId, days = 7) {
    const today = getAnalyticDay();
    
    const historyDays = [];
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setUTCDate(d.getUTCDate() - i);
        historyDays.push(d);
    }

    try {
        const analyticsRaw = await GuildAnalytics.find({
            guildId,
            date: { $gte: historyDays[0], $lte: historyDays[days - 1] }
        }).sort({ date: 1 });

        const analyticsMap = new Map(analyticsRaw.map(a => [a.date.toISOString(), a]));
        
        const stats = historyDays.map(date => {
            const ISO = date.toISOString();
            const data = analyticsMap.get(ISO) || { joins: 0, leaves: 0, messages: 0 };
            return {
                date: `${date.getDate()}/${date.getMonth() + 1}`,
                joins: data.joins || 0,
                leaves: data.leaves || 0,
                messages: data.messages || 0
            };
        });

        const todayISO = today.toISOString();
        const todayData = analyticsMap.get(todayISO) || { joins: 0, leaves: 0, messages: 0 };
        const todayStats = {
            joins: todayData.joins || 0,
            leaves: todayData.leaves || 0,
            messages: todayData.messages || 0
        };

        return { stats, todayStats, days };
    } catch (err) {
        console.error("[SERVER] Analytics Fetch Error:", err);
        return {
            stats: historyDays.map(d => ({ date: `${d.getDate()}/${d.getMonth() + 1}`, joins: 0, leaves: 0, messages: 0 })),
            todayStats: { joins: 0, leaves: 0, messages: 0 },
            days
        };
    }
}

let commonDataCache = null;
let commonDataCacheExpiresAt = 0;
let commonDataRefreshing = null;

function clearCommonDataCache() {
    commonDataCache = null;
    commonDataCacheExpiresAt = 0;
}

async function refreshCommonData(client) {
    if (commonDataRefreshing) return commonDataRefreshing;
    commonDataRefreshing = (async () => {
        const guildId = configProvider.get("GUILD_ID");
        let guildName = "Unknown Guild";
        let guildIcon = null;
        let roles = [];
        let channels = [];
        let categories = [];
        try {
            if (guildId) {
                const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
                if (guild) {
                    guildName = guild.name;
                    guildIcon = typeof guild.iconURL === 'function' ? guild.iconURL({ size: 128 }) : null;
                    roles = guild.roles.cache
                        .filter(r => !r.managed && r.id !== guild.id)
                        .map(r => ({ id: r.id, name: r.name, color: r.hexColor, position: r.rawPosition }));
                    
                    const allChannels = guild.channels.cache;
                    channels = allChannels
                        .filter(c => c && (c.type === 0 || c.type === 2))
                        .map(c => ({ id: c.id, name: c.name, position: c.rawPosition, type: c.type }));
                    categories = allChannels
                        .filter(c => c && c.type === 4)
                        .map(c => ({ id: c.id, name: c.name, position: c.rawPosition }));
                }
            }
        } catch (e) {
            console.error("[SERVER] Error fetching guild data:", e);
        }

        commonDataCache = { 
            guildName, 
            guildIcon,
            serverNameAr: configProvider.get("SERVER_NAME_AR") || "بلود",
            serverNameEn: configProvider.get("SERVER_NAME_EN") || "Blood",
            prefix: configProvider.get("PREFIX") || "$",
            roles: roles.sort((a,b) => b.position - a.position),
            channels: channels.sort((a,b) => a.position - b.position),
            categories: categories.sort((a,b) => a.position - b.position),
            guildMemberCount: guildId ? (client.guilds.cache.get(guildId)?.memberCount || 0) : 0
        };
        commonDataCacheExpiresAt = Date.now() + 120000; // Cache for 2m
        return commonDataCache;
    })().finally(() => {
        commonDataRefreshing = null;
    });
    return commonDataRefreshing;
}

async function getCommonData(client) {
    if (commonDataCache) {
        if (Date.now() >= commonDataCacheExpiresAt) {
            refreshCommonData(client).catch(() => {});
        }
        return commonDataCache;
    }
    return refreshCommonData(client);
}

module.exports = {
    keyToPanelInit,
    checkAdmin,
    getAnalyticsData,
    getCommonData,
    clearCommonDataCache
};
