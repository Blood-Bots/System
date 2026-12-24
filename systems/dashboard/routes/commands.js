const express = require('express');
const fs = require('fs');
const path = require('path');
const configProvider = require('../../core/configProvider');
const Alias = require('../../../models/users/Alias');
const { getCommonData } = require('../middlewares');
const logger = require('../../../utils/core/logger');
const { t } = require('../../../utils/core/i18n');

const COMMAND_DESCRIPTIONS = {
    add: "إضافة عضو إلى التذكرة",
    close: "إغلاق التذكرة الحالية",
    delete: "حذف التذكرة الحالية نهائياً",
    open: "إعادة فتح التذكرة المغلقة",
    remove: "إزالة عضو من التذكرة",
    rename: "إعادة تسمية روم التذكرة",
    "delete-tickets": "حذف جميع التذاكر المغلقة",
    clear: "مسح عدد محدد من الرسائل في القناة",
    ban: "حظر عضو من السيرفر",
    unban: "إلغاء حظر عضو من السيرفر",
    unbanall: "إلغاء حظر جميع المحظورين في السيرفر",
    kick: "طرد عضو من السيرفر",
    mute: "كتم عضو كتابياً ومنعه من الشات",
    unmute: "إلغاء الكتم الكتابي عن عضو",
    mutevoice: "كتم عضو صوتياً في الرومات الصوتية",
    unmutevoice: "إلغاء الكتم الصوتي عن عضو",
    timeout: "عزل عضو مؤقتاً (تايم أوت)",
    untimeout: "إلغاء العزل المؤقت عن عضو",
    warn: "تحذير عضو في السيرفر",
    warns: "عرض سجل تحذيرات عضو",
    removewarn: "إزالة تحذير معين عن عضو",
    resetwarns: "تصفير جميع تحذيرات عضو",
    lock: "قفل القناة ومنع الكتابة فيها",
    unlock: "فتح القناة والسماح بالكتابة",
    show: "إظهار الروم للأعضاء",
    hide: "إخفاء الروم عن الأعضاء",
    "show-all": "إظهار جميع الرومات في السيرفر",
    "hide-all": "إخفاء جميع الرومات في السيرفر",
    role: "إعطاء أو إزالة رتبة من عضو",
    rolemultiple: "إعطاء رتبة لعدة أعضاء دفعة واحدة",
    rar: "إزالة رتبة من جميع من يحملها",
    roleicon: "تغيير أيقونة الرتبة",
    createrole: "إنشاء رتبة جديدة في السيرفر",
    inrole: "عرض قائمة الأعضاء الحاملين لرتبة معينة",
    nickname: "تغيير اللقب المستعار لعضو",
    move: "نقل عضو أو جميع الأعضاء بين الرومات الصوتية",
    come: "استدعاء عضو للشات الحالي عبر إشعار خاص",
    dm: "إرسال رسالة خاصة من البوت لعضو",
    say: "إرسال رسالة في الشات باسم البوت",
    prison: "سجن عضو وسحب رتبه ونقله لروم السجن",
    unprison: "فك سجن عضو وإعادة رتبه السابقة",
    slowmode: "تحديد وضع التهدئة (Slowmode) للقناة",
    addemoji: "إضافة إيموجي جديد إلى السيرفر",
    addsticker: "إضافة ستيكر جديد إلى السيرفر",
    bots: "عرض إحصائيات وقائمة بوتات السيرفر",
    managepoints: "إدارة وتعديل نقاط طاقم الإدارة",
    "manage-auto": "إدارة أنظمة التفاعل التلقائي",
    setlevel: "تعديل مستوى اللفل لعضو في نظام النقاط",
    "reset-message": "تصفير إحصائيات رسائل الأعضاء",
    "reset-points": "تصفير نقاط طاقم الإدارة",
    resetinvites: "تصفير سجل دعوات الأعضاء",
    image: "تغيير خلفية بطاقات Nitro و Boost",
    "t-roles": "إدارة الرتب المؤقتة",
    afk: "تفعيل وضع الغياب التلقائي (AFK)",
    avatar: "عرض الصورة الشخصية للعضو أو السيرفر",
    banner: "عرض بنر البروفايل الخاص بالعضو",
    boost: "عرض إحصائيات ومستوى البوست للعضو",
    nitro: "عرض تفاصيل وشارة النيترو للمستخدم وموعد الترقية",
    top: "عرض لوحة المتصدرين في الشات والفويس",
    "top-points": "عرض قائمة أكثر الإداريين نقاطاً",
    points: "عرض رصيد نقاط الإداري الحالية",
    user: "عرض معلومات وتفاصيل حساب العضو",
    id: "عرض بطاقة الهوية والإحصائيات الخاصة بالعضو",
    invites: "عرض عدد ودعوات العضو في السيرفر",
    help: "عرض قائمة مساعدة الأوامر وشرحها",
    tax: "حساب ضريبة تحويل رصيد بروبوت",
    translate: "ترجمة النصوص بين اللغات المختلفة",
    calc: "آلة حاسبة لإجراء العمليات الحسابية",
    font: "زخرفة النصوص والأسماء بأشكال متعددة",
    roles: "عرض قائمة رتب السيرفر وعدد أعضائها",
    snipe: "استرجاع آخر رسالة تم حذفها في الروم",
    azkar: "عرض وقراءة الأذكار اليومية",
    state: "عرض إحصائيات تفاعل السيرفر بالرسم البياني",
    box: "نظام صناديق الهدايا والقيف اواي",
    gstart: "بدء قيف اواي جديد في السيرفر",
    gend: "إنهاء القيف اواي وتحديد الفائزين فوراً",
    greet: "إعداد رسالة الترحيب بالأعضاء الجدد",
    greetmsg: "تعديل نص ورسالة الترحيب",
    greetdel: "حذف إعدادات الترحيب",
    greetshow: "عرض رسالة الترحيب الحالية",
    setavatar: "تغيير صورة البوت الرمزية",
    setname: "تغيير اسم البوت في الديسكورد",
    setbio: "تغيير البايو / وصف البوت",
    setbanner: "تغيير بنر البوت الرئيسي",
    permission: "إدارة وعرض أذونات الرتب",
    setup: "إعداد وتجهيز إعدادات البوت الأولية",
    whitelist: "إضافة مستخدم لقائمة الحماية البيضاء",
    unwhitelist: "إزالة مستخدم من قائمة الحماية البيضاء",
    status: "عرض حالة أنظمة الحماية وتفعيلها",
    autoreply: "إضافة رد تلقائي ذكي في الشات",
    deleteautoreply: "حذف رد تلقائي محدد",
    clearautoreply: "حذف جميع الردود التلقائية",
    aliases: "عرض وإضافة اختصارات بديلة للأوامر",
    "remove-aliases": "حذف اختصار مخصص لأمر",
    log: "إعداد قنوات تسجيل اللوج المختلفة",
    "log-creat": "إنشاء قنوات اللوج تلقائياً برومتها",
    "log-delete": "حذف جميع قنوات اللوج",
    "edit-log": "تعديل إعدادات قناة لوج محددة",
    blacklist: "إضافة قناة أو عضو إلى القائمة السوداء",
    unblacklist: "إزالة قناة أو عضو من القائمة السوداء",
    "reset-ai": "إعادة تعيين ذاكرة الذكاء الاصطناعي",
    resetai: "إعادة تعيين ذاكرة الذكاء الاصطناعي",
    lang: "تغيير لغة البوت في السيرفر (عربي / إنجليزي)"
};

const COMMAND_DESCRIPTIONS_EN = {
    add: "Add a member to the ticket",
    close: "Close the current ticket",
    delete: "Permanently delete the current ticket",
    open: "Reopen a closed ticket",
    remove: "Remove a member from the ticket",
    rename: "Rename the ticket channel",
    "delete-tickets": "Delete all closed tickets",
    clear: "Delete a specific number of messages in a channel",
    ban: "Ban a member from the server",
    unban: "Unban a member from the server",
    unbanall: "Unban all banned users in the server",
    kick: "Kick a member from the server",
    mute: "Text mute a member in chat",
    unmute: "Remove text mute from a member",
    mutevoice: "Voice mute a member in voice channels",
    unmutevoice: "Remove voice mute from a member",
    timeout: "Temporarily timeout a member",
    untimeout: "Remove timeout from a member",
    warn: "Warn a member in the server",
    warns: "View a member's warning history",
    removewarn: "Remove a specific warning from a member",
    resetwarns: "Reset all warnings for a member",
    lock: "Lock a channel and prevent typing",
    unlock: "Unlock a channel and allow typing",
    show: "Show a channel to members",
    hide: "Hide a channel from members",
    "show-all": "Show all channels in the server",
    "hide-all": "Hide all channels in the server",
    role: "Give or remove a role from a member",
    rolemultiple: "Give a role to multiple members at once",
    rar: "Remove a role from everyone who has it",
    roleicon: "Change a role's icon",
    createrole: "Create a new role in the server",
    inrole: "List members who have a specific role",
    nickname: "Change a member's nickname",
    move: "Move a member or all members between voice channels",
    come: "Summon a member to the current chat via DM",
    dm: "Send a direct message from the bot to a member",
    say: "Send a message in chat as the bot",
    prison: "Jail a member, strip roles, and move to prison channel",
    unprison: "Release a jailed member and restore previous roles",
    slowmode: "Set slowmode delay for a channel",
    addemoji: "Add a new emoji to the server",
    addsticker: "Add a new sticker to the server",
    bots: "View server bot stats and list",
    managepoints: "Manage and edit staff points",
    "manage-auto": "Manage auto-interaction systems",
    setlevel: "Edit a member's level in the points system",
    "reset-message": "Reset member message statistics",
    "reset-points": "Reset staff points",
    resetinvites: "Reset member invite logs",
    image: "Change Nitro & Boost card background",
    "t-roles": "Manage temporary roles",
    afk: "Enable auto-AFK status",
    avatar: "View member or server avatar",
    banner: "View member profile banner",
    boost: "View member boost stats and level",
    nitro: "View user Nitro badge and upgrade date",
    top: "View chat and voice leaderboard",
    "top-points": "View top staff members by points",
    points: "View current staff points balance",
    user: "View member account info and details",
    id: "View member ID card and stats",
    invites: "View member server invite count",
    help: "View commands help menu and usage",
    tax: "Calculate ProBot transfer tax",
    translate: "Translate text between languages",
    calc: "Calculator for math operations",
    font: "Stylize text and names with multiple fonts",
    roles: "View server roles list and member counts",
    snipe: "Recover the last deleted message in a channel",
    azkar: "View and read daily Azkar",
    state: "View server activity stats chart",
    box: "Gift boxes and giveaway system",
    gstart: "Start a new giveaway in the server",
    gend: "End a giveaway and pick winners immediately",
    greet: "Configure welcome message for new members",
    greetmsg: "Edit welcome message text",
    greetdel: "Delete welcome settings",
    greetshow: "View current welcome message",
    setavatar: "Change the bot's avatar",
    setname: "Change the bot's Discord username",
    setbio: "Change the bot's bio / description",
    setbanner: "Change the bot's main banner",
    permission: "Manage and view role permissions",
    setup: "Configure initial bot settings",
    whitelist: "Add a user to the protection whitelist",
    unwhitelist: "Remove a user from the protection whitelist",
    status: "View and toggle protection systems status",
    autoreply: "Add a smart auto-reply in chat",
    deleteautoreply: "Delete a specific auto-reply",
    clearautoreply: "Delete all auto-replies",
    aliases: "View and add alternative command aliases",
    "remove-aliases": "Remove a custom command alias",
    log: "Configure various log channels",
    "log-creat": "Automatically create log channels and category",
    "log-delete": "Delete all log channels",
    "edit-log": "Edit settings of a specific log channel",
    blacklist: "Add a channel or member to the blacklist",
    unblacklist: "Remove a channel or member from the blacklist",
    "reset-ai": "Reset AI conversation memory",
    resetai: "Reset AI conversation memory",
    lang: "Change server bot language (Arabic / English)"
};

function normalizeCategoryName(raw) {
    if (!raw) return "General";
    const lower = raw.toLowerCase().trim();
    if (lower === "ticket" || lower === "tickets") return "Tickets";
    if (lower === "admin") return "Admin";
    if (lower === "general") return "General";
    if (lower === "system") return "System";
    if (lower === "giveaway") return "Giveaway";
    if (lower === "greet") return "Greet";
    if (lower === "owner") return "Owner";
    if (lower === "staff") return "Staff";
    if (lower === "moderation") return "Moderation";
    if (lower === "protection") return "Protection";
    if (lower === "config") return "Config";
    return raw.charAt(0).toUpperCase() + raw.slice(1);
}

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    const cachedByLang = { ar: { data: null, expiresAt: 0 }, en: { data: null, expiresAt: 0 } };

    router.get("/dashboard/commands", checkAdminMiddleware, async (req, res) => {
        try {
            const lang = res.locals.lang === 'en' ? 'en' : 'ar';
            const descMap = lang === 'en' ? COMMAND_DESCRIPTIONS_EN : COMMAND_DESCRIPTIONS;
            const cacheEntry = cachedByLang[lang];
            let allCommands = [];
            if (cacheEntry.data && Date.now() < cacheEntry.expiresAt) {
                allCommands = cacheEntry.data;
            } else {
                const commandsRoot = path.join(__dirname, "..", "..", "..", "commands");
                const prefixDir = path.join(commandsRoot, "prefix");
                const slashDir = path.join(commandsRoot, "slash");
                const ticketDir = path.join(commandsRoot, "ticket");
                
                const scanDirectory = (dir, defaultCategory) => {
                    const results = [];
                    if (!fs.existsSync(dir)) return results;
                    const items = fs.readdirSync(dir, { withFileTypes: true });
                    for (const item of items) {
                        const fullPath = path.join(dir, item.name);
                        if (item.isDirectory()) {
                            results.push(...scanDirectory(fullPath, item.name));
                        } else if (item.name.endsWith(".js")) {
                            const cmdName = item.name.replace(".js", "").toLowerCase();
                            let description = descMap[cmdName] || "";
                            if (!description) {
                                try {
                                    const cmd = require(fullPath);
                                    description = cmd.data?.description || cmd.description || "";
                                } catch (e) {}
                            }
                            results.push({
                                name: cmdName,
                                category: normalizeCategoryName(defaultCategory),
                                description: description || t("dash_routes.cmd_details_fallback", lang, { cmd: cmdName }),
                                filePath: fullPath
                            });
                        }
                    }
                    return results;
                };

                const prefixCommandsList = scanDirectory(prefixDir, "General");
                const slashCommandsList = scanDirectory(slashDir, "General");
                const ticketCommandsList = scanDirectory(ticketDir, "Tickets");

                const commandsMap = new Map();
                
                for (const cmd of prefixCommandsList) {
                    commandsMap.set(cmd.name, {
                        name: cmd.name,
                        category: cmd.category,
                        description: cmd.description,
                        hasPrefix: true,
                        hasSlash: false
                    });
                }

                for (const cmd of ticketCommandsList) {
                    if (commandsMap.has(cmd.name)) {
                        const existing = commandsMap.get(cmd.name);
                        existing.hasPrefix = true;
                    } else {
                        commandsMap.set(cmd.name, {
                            name: cmd.name,
                            category: cmd.category,
                            description: cmd.description,
                            hasPrefix: true,
                            hasSlash: false
                        });
                    }
                }
                
                for (const cmd of slashCommandsList) {
                    if (commandsMap.has(cmd.name)) {
                        const existing = commandsMap.get(cmd.name);
                        existing.hasSlash = true;
                        if (!existing.description || existing.description.startsWith("تفاصيل وإعدادات")) {
                            if (cmd.description) existing.description = cmd.description;
                        }
                    } else {
                        commandsMap.set(cmd.name, {
                            name: cmd.name,
                            category: cmd.category,
                            description: cmd.description,
                            hasPrefix: false,
                            hasSlash: true
                        });
                    }
                }
                
                allCommands = Array.from(commandsMap.values()).sort((a,b) => a.name.localeCompare(b.name));
                cacheEntry.data = allCommands;
                cacheEntry.expiresAt = Date.now() + 30000;
            }

            const guildId = configProvider.get("GUILD_ID");
            const [aliases, commonData] = await Promise.all([
                Alias.find({ guildId }).lean(),
                getCommonData(client)
            ]);
            const disabledCommands = configProvider.get("DISABLED_COMMANDS") || [];

            const commandsConfig = {};
            for (const [key, value] of configProvider.cache.entries()) {
                if (key.startsWith("CMD_CONFIG_")) {
                    const cmdName = key.replace("CMD_CONFIG_", "").toLowerCase();
                    commandsConfig[cmdName] = value;
                }
            }

            res.render("commands", {
                user: req.user,
                allCommands,
                aliases: aliases,
                disabledCommands: disabledCommands,
                commandsConfig: commandsConfig,
                success: req.query.success === '1',
                ...commonData
            });
        } catch (err) {
            console.error("[COMMANDS DASHBOARD ERROR]", err);
            res.status(500).send("Error loading commands dashboard");
        }
    });

    router.get("/dashboard/commands/manage/:name", checkAdminMiddleware, async (req, res) => {
        try {
            const commandName = req.params.name.toLowerCase();
            
            const commandsRoot = path.join(__dirname, "..", "..", "..", "commands");
            const prefixDir = path.join(commandsRoot, "prefix");
            const slashDir = path.join(commandsRoot, "slash");
            const ticketDir = path.join(commandsRoot, "ticket");
            
            const findCommandInDir = (dir, name) => {
                if (!fs.existsSync(dir)) return false;
                const items = fs.readdirSync(dir, { withFileTypes: true });
                for (const item of items) {
                    if (item.isDirectory()) {
                        if (findCommandInDir(path.join(dir, item.name), name)) return true;
                    } else if (item.name.endsWith(".js")) {
                        const cmdName = item.name.replace(".js", "").toLowerCase();
                        if (cmdName === name) return true;
                    }
                }
                return false;
            };

            const hasSlash = findCommandInDir(slashDir, commandName);
            const hasPrefix = findCommandInDir(prefixDir, commandName) || 
                              findCommandInDir(ticketDir, commandName) ||
                              fs.existsSync(path.join(commandsRoot, `${commandName}.js`));

            if (!hasPrefix && !hasSlash) {
                return res.status(404).send("Command Not Found");
            }

            const guildId = configProvider.get("GUILD_ID");
            const [aliasDoc, commonData] = await Promise.all([
                Alias.findOne({ commandName, guildId }).lean(),
                getCommonData(client)
            ]);
            const commandAliases = aliasDoc ? aliasDoc.aliases : [];

            const configKey = `CMD_CONFIG_${commandName.toLowerCase()}`;
            let commandConfig = configProvider.get(configKey) || {};
            const allCommandRoles = configProvider.get("COMMAND_ROLE_IDS") || {};
            if (!commandConfig.enabledRoles || commandConfig.enabledRoles.length === 0) {
                const legacyRoles = allCommandRoles[commandName.toLowerCase()] || allCommandRoles[commandName] || [];
                if (legacyRoles.length > 0) {
                    commandConfig = { ...commandConfig, enabledRoles: legacyRoles };
                }
            }

            const { getCommandLimit } = require("../../moderation/commandUsageLimit");
            const dailyLimit = getCommandLimit(commandName);

            res.render("command-manage", {
                user: req.user,
                commandName,
                hasPrefix,
                hasSlash,
                commandConfig,
                commandAliases,
                dailyLimit,
                ...commonData
            });
        } catch (err) {
            console.error("[COMMAND MANAGE GET ERROR]", err);
            res.status(500).send("Error loading command management page");
        }
    });

    router.post("/dashboard/commands/config", checkAdminMiddleware, async (req, res) => {
        try {
            const { 
                commandName, 
                disabledRoles, 
                enabledRoles, 
                disabledChannels, 
                enabledChannels, 
                autoDeleteInvocation, 
                autoDeleteReply,
                autoDeleteReplyDuration,
                dailyLimit
            } = req.body;
            
            if (!commandName) {
                return res.status(400).json({ error: "Missing commandName" });
            }
            
            const configKey = `CMD_CONFIG_${commandName.toLowerCase()}`;
            const configValue = {
                disabledRoles: Array.isArray(disabledRoles) ? disabledRoles : (disabledRoles ? [disabledRoles] : []),
                enabledRoles: Array.isArray(enabledRoles) ? enabledRoles : (enabledRoles ? [enabledRoles] : []),
                disabledChannels: Array.isArray(disabledChannels) ? disabledChannels : (disabledChannels ? [disabledChannels] : []),
                enabledChannels: Array.isArray(enabledChannels) ? enabledChannels : (enabledChannels ? [enabledChannels] : []),
                autoDeleteInvocation: autoDeleteInvocation === "true" || autoDeleteInvocation === true,
                autoDeleteReply: autoDeleteReply === "true" || autoDeleteReply === true,
                autoDeleteReplyDuration: parseInt(autoDeleteReplyDuration) || 5
            };
            
            await configProvider.set(configKey, configValue);

            try {
                const allCommandRoles = configProvider.get("COMMAND_ROLE_IDS") || {};
                allCommandRoles[commandName.toLowerCase()] = configValue.enabledRoles;
                await configProvider.set("COMMAND_ROLE_IDS", allCommandRoles);
            } catch (syncErr) {
                console.error("[COMMAND CONFIG] Error syncing COMMAND_ROLE_IDS:", syncErr);
            }

            if (dailyLimit !== undefined) {
                try {
                    const { getAllCommandLimits } = require("../../moderation/commandUsageLimit");
                    const allLimits = getAllCommandLimits();
                    const parsedLimit = parseInt(dailyLimit, 10);
                    allLimits[commandName.toLowerCase()] = Number.isFinite(parsedLimit) && parsedLimit >= 0 ? parsedLimit : 0;
                    await configProvider.set("COMMAND_USAGE_LIMITS", allLimits);
                } catch (limitErr) {
                    console.error("[COMMAND CONFIG] Error syncing COMMAND_USAGE_LIMITS:", limitErr);
                }
            }
            
            res.json({ success: true });
        } catch (err) {
            console.error("[COMMAND CONFIG ERROR]", err);
            res.status(500).json({ error: "Internal Server Error" });
        }
    });

    router.post("/dashboard/commands/alias", checkAdminMiddleware, async (req, res) => {
        try {
            const { commandName, aliases } = req.body;
            const guildId = configProvider.get("GUILD_ID");
            
            const aliasArray = aliases ? aliases.split(',').map(a => a.trim()).filter(a => a !== "") : [];
            
            await Alias.findOneAndUpdate(
                { commandName, guildId },
                { aliases: aliasArray },
                { upsert: true, returnDocument: 'after' }
            );

            logger.success("SERVER", `Success: aliases updated for ${commandName}`);

            const { loadAliases } = require('../../../handlers/commandHandler');
            await loadAliases();

            if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
                return res.json({ success: true });
            }
            res.redirect("/dashboard/commands?success=1");
        } catch (err) {
            console.error("[ALIAS UPDATE ERROR]", err);
            if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
                return res.status(500).json({ error: "Error updating aliases", message: err.message });
            }
            res.status(500).send("Error updating aliases: " + err.message);
        }
    });

    router.post("/dashboard/commands/status", checkAdminMiddleware, async (req, res) => {
        try {
            const { commandName, status } = req.body;
            let disabledCommands = configProvider.get("DISABLED_COMMANDS") || [];
            
            if (status === 'disable') {
                if (!disabledCommands.includes(commandName)) {
                    disabledCommands.push(commandName);
                }
            } else {
                disabledCommands = disabledCommands.filter(c => c !== commandName);
            }

            await configProvider.set("DISABLED_COMMANDS", disabledCommands);
            if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
                return res.json({ success: true });
            }
            res.redirect("/dashboard/commands?success=1");
        } catch (err) {
            console.error("[STATUS UPDATE ERROR]", err);
            if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
                return res.status(500).json({ error: "Error updating command status" });
            }
            res.status(500).send("Error updating command status");
        }
    });

    return router;
};
