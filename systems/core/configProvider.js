const Settings = require('../../models/guild/Settings');
const { COMMAND_ROLE_IDS, GLOBAL_BYPASS_ROLE_IDS, AUTO_ROLE_IDS, TEXT_MUTED_ROLE_ID, PRISON_ROLE_ID, BLACKLISTED_CHANNELS } = require('../../config/defaults');
const logger = require('../../utils/core/logger');

class ConfigProvider {
    constructor() {
        this.cache = new Map();
        this.isInitialized = false;
        this.registry = {
            GUILD_ID: { category: 'moderation', label: 'Server ID (Guild ID)' },
            VOICE_CHANNEL_ID: { category: 'moderation', label: 'Voice Channel ID' },
            WELCOME_CHANNEL_ID: { category: 'moderation', label: 'Welcome Channel ID' },
            LOG_CHANNEL_ID: { category: 'moderation', label: 'Log Channel ID' },
            INVITE_LOG_CHANNEL_ID: { category: 'moderation', label: 'Invite Log Channel ID (روم سجل الدعوات)', labelEn: 'Invite Log Channel ID' },
            NICK_ROLE_ID: { category: 'roles', label: 'Nick Role ID' },
            PIC_ROLE_ID: { category: 'roles', label: 'Picture Role ID' },
            COME_ROLE_ID: { category: 'roles', label: 'رتبة أمر تعال (COME ROLE)', labelEn: 'Come Command Role (COME ROLE)', type: 'array' },
            SERVER_INVITE_LINK: { category: 'general', label: 'Server Invite Link' },
            SERVER_NAME_AR: { category: 'general', label: 'Server Name (Arabic)' },
            SERVER_NAME_EN: { category: 'general', label: 'Server Name (English)' },
            BOT_LANG: { category: 'general', label: 'Bot Language (ar / en)' },
            DASHBOARD_LANG: { category: 'general', label: 'Dashboard Default Language (ar / en)' },
            OWNER_ID: { category: 'general', label: 'Owner IDs (Comma separated)', type: 'array' },
            AI_CHANNEL_ID: { category: 'moderation', label: 'AI Chat Channel' },
            AUTO_TOP_CHANNEL_ID: { category: 'general', label: 'روم التوب اليومي ومكافآت الرسائل (Auto Top Channel)', labelEn: 'Daily Top & Message Rewards Channel (Auto Top)' },
            SALARY_TIERS: { category: 'general', label: 'سلم مكافآت الرسائل (مثال: 500=40m, 1000=85m, 1500=130m, 3000=200m)', labelEn: 'Message Salary Tiers (e.g. 500=40m, 1000=85m, 1500=130m, 3000=200m)' },
            SALARY_IGNORED_CHANNELS: { category: 'general', label: 'الرومات المستثناة من حساب الرسائل', labelEn: 'Ignored Channels for Message Counting', type: 'array' },
            SALARY_MESSAGES_PER_COUNT: { category: 'general', label: 'عدد الرسائل المطلوبة لاحتساب رسالة واحدة', labelEn: 'Messages Required Per Count' },
            BOOST_SYSTEM_ENABLED: { category: 'general', label: 'تفعيل نظام شكر البوست', labelEn: 'Enable Boost Thanks System' },
            BOOST_CHANNEL_ID: { category: 'general', label: 'روم إشعارات البوست', labelEn: 'Boost Notifications Channel' },
            BOOST_MESSAGE_TEXT: { category: 'general', label: 'نص رسالة شكر البوست', labelEn: 'Boost Thank-You Message Text' },
            DISABLED_COMMANDS: { category: 'general', label: 'Disabled Commands', type: 'array' },

            PANEL_CHANNEL_ID: { category: 'tickets_panels', label: 'Support Panel Channel' },
            APPLY_PANEL_CHANNEL_ID: { category: 'tickets_panels', label: 'Apply Panel Channel' },
            ADS_PANEL_CHANNEL_ID: { category: 'tickets_panels', label: 'Ads Panel Channel' },
            STAFF_PANEL_CHANNEL_ID: { category: 'tickets_panels', label: 'Staff Panel Channel' },
            RESPONSIBILITIES_PANEL_CHANNEL_ID: { category: 'tickets_panels', label: 'Responsibilities Panel Channel' },
            GIRLS_APPLY_PANEL_CHANNEL_ID: { category: 'tickets_panels', label: 'Girls Apply Panel Channel' },

            SUPPORT_LOG_CHANNEL_ID: { category: 'tickets_panels', label: 'Support Ticket Logs' },
            APPLY_LOG_CHANNEL_ID: { category: 'tickets_panels', label: 'Apply Ticket Logs' },
            ADS_LOG_CHANNEL_ID: { category: 'tickets_panels', label: 'Ads Ticket Logs' },
            STAFF_LOG_CHANNEL_ID: { category: 'tickets_panels', label: 'Staff Ticket Logs' },
            RESPONSIBILITIES_LOG_CHANNEL_ID: { category: 'tickets_panels', label: 'Responsibilities Ticket Logs' },
            GIRLS_APPLY_LOG_CHANNEL_ID: { category: 'tickets_panels', label: 'Girls Apply Ticket Logs' },

            TICKET_INACTIVITY_CLOSE: { category: 'tickets_panels', label: 'إغلاق تذاكر الدعم عند الخمول (30 دقيقة)', labelEn: 'Auto-close Support Tickets on Inactivity (30m)' },
            STAFF_INACTIVITY_CLOSE: { category: 'tickets_panels', label: 'إغلاق تذاكر الطاقم عند الخمول (30 دقيقة)', labelEn: 'Auto-close Staff Tickets on Inactivity (30m)' },
            ADS_INACTIVITY_CLOSE: { category: 'tickets_panels', label: 'إغلاق تذاكر الإعلانات عند الخمول (30 دقيقة)', labelEn: 'Auto-close Ads Tickets on Inactivity (30m)' },
            GIRLS_APPLY_INACTIVITY_CLOSE: { category: 'tickets_panels', label: 'إغلاق تذاكر البنات عند الخمول (30 دقيقة)', labelEn: 'Auto-close Girls Tickets on Inactivity (30m)' },
            APPLY_INACTIVITY_CLOSE: { category: 'tickets_panels', label: 'إغلاق تذاكر التقديم عند الخمول (30 دقيقة)', labelEn: 'Auto-close Apply Tickets on Inactivity (30m)' },
            RESPONSIBILITIES_INACTIVITY_CLOSE: { category: 'tickets_panels', label: 'إغلاق تذاكر المسؤوليات عند الخمول (30 دقيقة)', labelEn: 'Auto-close Responsibilities Tickets on Inactivity (30m)' },

            CATEGORY_ID: { category: 'tickets_categories', label: 'Support Category' },
            APPLY_CATEGORY_ID: { category: 'tickets_categories', label: 'Apply Category' },
            ADS_CATEGORY_ID: { category: 'tickets_categories', label: 'Ads Category' },
            STAFF_CATEGORY_ID: { category: 'tickets_categories', label: 'Staff Category' },
            RESPONSIBILITIES_CATEGORY_ID: { category: 'tickets_categories', label: 'Responsibilities Category' },
            GIRLS_APPLY_CATEGORY_ID: { category: 'tickets_categories', label: 'Girls Apply Category' },

            CLOSED_TICKETS_CATEGORY_ID: { category: 'tickets_closed', label: 'Closed Support Category' },
            APPLY_CLOSED_CATEGORY_ID: { category: 'tickets_closed', label: 'Closed Apply Category' },
            ADS_CLOSED_CATEGORY_ID: { category: 'tickets_closed', label: 'Closed Ads Category' },
            STAFF_CLOSED_CATEGORY_ID: { category: 'tickets_closed', label: 'Closed Staff Category' },
            RESPONSIBILITIES_CLOSED_CATEGORY_ID: { category: 'tickets_closed', label: 'Closed Responsibilities Category' },
            GIRLS_APPLY_CLOSED_CATEGORY_ID: { category: 'tickets_closed', label: 'Closed Girls Apply Category' },

            TICKET_BLACKLIST_ROLE_ID: { category: 'tickets_roles', label: 'Ticket Blacklist Role' },
            SUPPORT_ROLES: { category: 'tickets_roles', label: 'Support Roles (Comma separated)', type: 'array' },
            APPLY_ROLES: { category: 'tickets_roles', label: 'Apply Support Roles', type: 'array' },
            APPLY_BLACKLIST_ROLE_ID: { category: 'tickets_roles', label: 'Apply Blacklist Role' },
            STAFF_ROLES: { category: 'tickets_roles', label: 'Staff Support Roles', type: 'array' },
            ADS_SUPPORT_ROLE_ID: { category: 'tickets_roles', label: 'Ads Support Role' },
            GIRLS_APPLICATION_ROLE_ID: { category: 'tickets_roles', label: 'Girls Apply Support Role', type: 'array' },
            RESPONSIBILITIES_SUPPORT_ROLE_ID: { category: 'tickets_roles', label: 'Responsibilities Support Role' },
            TICKET_MANAGEMENT_ROLE_ID: { category: 'tickets_roles', label: 'Ticket Management Role', type: 'array' },
            STAFF_MANAGEMENT_ROLE_ID: { category: 'tickets_roles', label: 'Staff Management Role', type: 'array' },
            ADS_MANAGEMENT_ROLE_ID: { category: 'tickets_roles', label: 'Ads Management Role', type: 'array' },
            GIRLS_APPLY_MANAGEMENT_ROLE_ID: { category: 'tickets_roles', label: 'Girls Apply Management Role', type: 'array' },
            APPLY_MANAGEMENT_ROLE_ID: { category: 'tickets_roles', label: 'Apply Management Role', type: 'array' },
            RESPONSIBILITIES_MANAGEMENT_ROLE_ID: { category: 'tickets_roles', label: 'Responsibilities Management Role', type: 'array' },

            COMMAND_ROLE_IDS: { category: 'roles', label: 'Command Permissions' },
            GLOBAL_BYPASS_ROLE_IDS: { category: 'roles', label: 'Global Bypass Roles', type: 'array' },
            AUTO_ROLE_IDS: { category: 'roles', label: 'Auto Roles', type: 'array' },
        };
    }

    getRegistry() {
        return this.registry;
    }

    async initialize() {
        if (this.isInitialized) return;

        try {
        } catch(e) {}
        
        const allSettings = await Settings.find({});
        for (const s of allSettings) {
            this.cache.set(s.key, s.value);
        }

        for (const [key, config] of Object.entries(this.registry)) {
            if (!this.cache.has(key)) {
                const defaultValue = process.env[key] !== undefined ? process.env[key] : (this._getInternalDefault(key));
                
                if (defaultValue !== undefined && defaultValue !== null) {
                    this.cache.set(key, defaultValue);
                }
            }
        }

        this.isInitialized = true;
        logger.success("CONFIG", "Initialized and Migrated successfully.");
    }

    _getInternalDefault(key) {
        try {
            const defaults = require('../../config/defaults');
            return defaults[key];
        } catch(e) {
            return undefined;
        }
    }

    get(key, defaultValue = null) {
        let val = this.cache.has(key) ? this.cache.get(key) : (process.env[key] || defaultValue);
        return val;
    }

    getArray(key, defaultValue = []) {
        let val = this.get(key, defaultValue);
        if (Array.isArray(val)) return val.map(v => typeof v === 'string' ? v.trim() : v).filter(Boolean);
        if (typeof val === 'string') {
            return val.split(',').map(v => v.trim()).filter(Boolean);
        }
        return Array.isArray(defaultValue) ? defaultValue : [];
    }

    async set(key, value) {
        this.cache.set(key, value);
        const config = this.registry[key];
        const updateDoc = { value };
        if (config) {
            updateDoc.category = config.category;
            updateDoc.label = config.label;
        }
        await Settings.findOneAndUpdate({ key }, updateDoc, { upsert: true });
    }

    async bulkSet(updates) {
        if (!updates || Object.keys(updates).length === 0) return;

        const operations = [];
        for (const [key, value] of Object.entries(updates)) {
            this.cache.set(key, value);
            
            const config = this.registry[key];
            const updateDoc = { value };
            if (config) {
                updateDoc.category = config.category;
                updateDoc.label = config.label;
            }

            operations.push({
                updateOne: {
                    filter: { key },
                    update: { $set: updateDoc },
                    upsert: true
                }
            });
        }

        if (operations.length > 0) {
            await Settings.bulkWrite(operations);
        }
    }

    async refresh() {
        this.cache.clear();
        this.isInitialized = false;
        await this.initialize();
    }

}

module.exports = new ConfigProvider();
