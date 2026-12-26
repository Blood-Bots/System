const express = require("express");
const passport = require("passport");
const DiscordStrategy = require("passport-discord").Strategy;
const session = require("express-session");
const MongoStore = require("connect-mongo").MongoStore;
const path = require("path");
const configProvider = require('../core/configProvider');
const logger = require('../../utils/core/logger');

const { checkAdmin, getCommonData } = require('./middlewares');
const {
    securityHeaders,
    createRateLimiter,
    sameOriginCsrf,
} = require('./middleware/security');
const { getOrCreateSecret } = require('../../utils/core/secretStore');

const authRoutes = require('./routes/auth');
const apiRoutes = require('./routes/api');
const settingsRoutes = require('./routes/settings');
const commandsRoutes = require('./routes/commands');
const automationRoutes = require('./routes/automation');
const tempVoiceRoutes = require('./routes/tempVoice');
const transcriptsRoutes = require('./routes/transcripts');
const externalApiRoutes = require('./routes/externalApi');
const logsRoutes = require('./routes/logs');
const protectionRoutes = require('./routes/protection');
const leaderboardRoutes = require('./routes/leaderboard');
const salariesRoutes = require('./routes/salaries');
const boostRoutes = require('./routes/boost');
const levelsRoutes = require('./routes/levels');
const azkarRoutes = require('./routes/azkar');
const assetsRoutes = require('./routes/assets');
const embedsRoutes = require('./routes/embeds');
const automationsRoutes = require('./routes/automations');

function init(client) {
    const app = express();
    app.disable("x-powered-by");
    app.set("trust proxy", 1);

    const PORT = process.env.PORT || 3000;
    const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
    const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
    const baseUrl = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
    const CALLBACK_URL = `${baseUrl}/auth/discord/callback`;

    const sessionSecret = getOrCreateSecret("SESSION_SECRET");

    app.set("view engine", "ejs");
    app.set("views", path.join(__dirname, "..", "..", "views"));

    app.locals.serverNameAr = configProvider.get("SERVER_NAME_AR") || "بلود";
    app.locals.serverNameEn = configProvider.get("SERVER_NAME_EN") || "Blood";
    const { getIconsaxSvg } = require('../../utils/iconsax');
    app.locals.getIconsax = getIconsaxSvg;

    app.use(securityHeaders);
    app.use("/api/", createRateLimiter({ windowMs: 60000, max: 60, message: "API rate limit exceeded." }));
    app.use(createRateLimiter({ windowMs: 60000, max: 180, message: "Too many dashboard requests." }));
    app.use(express.static(path.join(__dirname, "..", "..", "public")));
    app.use("/assets", express.static(path.join(__dirname, "..", "..", "assets")));
    app.get("/favicon.ico", (req, res) => res.status(204).end());
    app.use(express.urlencoded({ extended: true, limit: "2mb" }));
    app.use(express.json({ limit: "2mb" }));
    app.use(sameOriginCsrf(baseUrl));
    app.use((req, res, next) => {
        res.locals.getIconsax = getIconsaxSvg;
        next();
    });

    app.use(
        session({
            secret: sessionSecret,
            resave: false,
            saveUninitialized: false,
            cookie: {
                maxAge: 604800000,
                httpOnly: true,
                sameSite: "lax",
                secure: baseUrl.startsWith("https://"),
            },
            store: MongoStore.create({
                mongoUrl: process.env.MONGODB_URI,
                ttl: 7 * 24 * 60 * 60,
                touchAfter: 24 * 3600
            })
        })
    );

    app.use(passport.initialize());
    app.use(passport.session());

    const i18n = require("../../utils/core/i18n");
    app.use((req, res, next) => {
        const lang = i18n.getDashboardLang(req, configProvider);
        res.locals.lang = lang;
        res.locals.dir = lang === "en" ? "ltr" : "rtl";
        res.locals.t = (key, vars) => i18n.t(key, lang, vars);
        next();
    });

    app.get("/set-lang/:lang", (req, res) => {
        const requested = String(req.params.lang || "").toLowerCase();
        if (i18n.SUPPORTED_LANGS.includes(requested)) {
            req.session.lang = requested;
        }
        const backUrl = req.get("Referrer") || "/dashboard";
        res.redirect(backUrl);
    });

    if (CLIENT_ID && CLIENT_SECRET) {
        passport.use(
            new DiscordStrategy(
                {
                    clientID: CLIENT_ID,
                    clientSecret: CLIENT_SECRET,
                    callbackURL: CALLBACK_URL,
                    scope: ["identify", "guilds"],
                },
                (accessToken, refreshToken, profile, done) => {
                    return done(null, profile);
                }
            )
        );
    }

    passport.serializeUser((user, done) => done(null, user));

    const userProfileCache = new Map();
    const USER_CACHE_TTL = 10 * 60 * 1000;

    passport.deserializeUser(async (obj, done) => {
        try {
            const cached = userProfileCache.get(obj.id);
            if (cached && cached.expiresAt > Date.now()) {
                Object.assign(obj, cached.data);
                return done(null, obj);
            }

            const user = client.users.cache.get(obj.id) || await client.users.fetch(obj.id).catch(() => null);
            if (user) {
                obj.username = user.username;
                obj.globalName = user.globalName;
                obj.avatar = user.avatar;
                obj.avatarURL = user.displayAvatarURL({ extension: 'png', size: 128 });
                obj.nickname = user.globalName || user.username;
            }

            const targetGuildId = process.env.GUILD_ID || (client.guilds.cache.first() ? client.guilds.cache.first().id : null);
            if (targetGuildId) {
                const guild = client.guilds.cache.get(targetGuildId) || await client.guilds.fetch(targetGuildId).catch(() => null);
                if (guild) {
                    const member = guild.members.cache.get(obj.id) || await guild.members.fetch(obj.id).catch(() => null);
                    if (member) {
                        obj.nickname = member.nickname || member.displayName || obj.nickname;
                    }
                }
            }

            userProfileCache.set(obj.id, {
                data: {
                    username: obj.username,
                    globalName: obj.globalName,
                    avatar: obj.avatar,
                    avatarURL: obj.avatarURL,
                    nickname: obj.nickname
                },
                expiresAt: Date.now() + USER_CACHE_TTL
            });
        } catch (err) {}
        done(null, obj);
    });

    const checkAdminMiddleware = checkAdmin(client);

    app.use("/", authRoutes(client, checkAdminMiddleware));
    app.use("/", apiRoutes(client, checkAdminMiddleware));
    app.use("/", settingsRoutes(client, checkAdminMiddleware));
    app.use("/", commandsRoutes(client, checkAdminMiddleware));
    app.use("/", automationRoutes(client, checkAdminMiddleware));
    app.use("/", tempVoiceRoutes(client, checkAdminMiddleware));
    app.use("/", transcriptsRoutes(client));
    app.use("/", externalApiRoutes());
    app.use("/", logsRoutes(client, checkAdminMiddleware));
    app.use("/", protectionRoutes(client, checkAdminMiddleware));
    app.use("/", leaderboardRoutes(client, checkAdminMiddleware));
    app.use("/", salariesRoutes(client, checkAdminMiddleware));
    app.use("/", boostRoutes(client, checkAdminMiddleware));
    app.use("/", levelsRoutes(client, checkAdminMiddleware));
    app.use("/", azkarRoutes(client, checkAdminMiddleware));
    app.use("/", assetsRoutes(client, checkAdminMiddleware));
    app.use("/", embedsRoutes(client, checkAdminMiddleware));
    app.use("/", automationsRoutes(client));

    app.get("/", (req, res) => res.redirect("/dashboard"));

    app.use(async (req, res, next) => {
        try {
            const commonData = await getCommonData(client);
            res.status(404).render("404", {
                user: req.user,
                ...commonData
            });
        } catch (err) {
            res.status(404).render("404", { user: req.user });
        }
    });

    app.use(async (err, req, res, next) => {
        console.error("[SERVER ERROR]", err);
        try {
            const commonData = await getCommonData(client);
            res.status(500).render("404", {
                user: req.user,
                ...commonData
            });
        } catch (e) {
            res.status(500).render("404", { user: req.user });
        }
    });

    app.listen(PORT, () => {
        logger.success("SERVER", `Combined Dashboard server running on port ${PORT}`);
        setTimeout(() => getCommonData(client).catch(() => {}), 2000);
    });
}

module.exports = { init };
