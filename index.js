require("dotenv").config();

const REQUIRED_ENV_VARS = ["DISCORD_TOKEN", "MONGODB_URI"];
const missingEnvVars = REQUIRED_ENV_VARS.filter((k) => !process.env[k] || !String(process.env[k]).trim());
if (missingEnvVars.length > 0) {
  console.error(`[BOOT] Missing required environment variables: ${missingEnvVars.join(", ")}`);
  process.exit(1);
}

const origNumToLocale = Number.prototype.toLocaleString;
Number.prototype.toLocaleString = function(locales = 'en-US', options) {
  if (!locales || (typeof locales === 'string' && locales.startsWith('ar'))) locales = 'en-US';
  return origNumToLocale.call(this, locales, options);
};

const origDateToLocale = Date.prototype.toLocaleString;
Date.prototype.toLocaleString = function(locales = 'en-US', options) {
  if (!locales || (typeof locales === 'string' && locales.startsWith('ar'))) locales = 'en-US';
  return origDateToLocale.call(this, locales, options);
};

const origDateToLocaleDate = Date.prototype.toLocaleDateString;
Date.prototype.toLocaleDateString = function(locales = 'en-US', options) {
  if (!locales || (typeof locales === 'string' && locales.startsWith('ar'))) locales = 'en-US';
  return origDateToLocaleDate.call(this, locales, options);
};

const origDateToLocaleTime = Date.prototype.toLocaleTimeString;
Date.prototype.toLocaleTimeString = function(locales = 'en-US', options) {
  if (!locales || (typeof locales === 'string' && locales.startsWith('ar'))) locales = 'en-US';
  return origDateToLocaleTime.call(this, locales, options);
};

require('./utils/core/errorInterceptor');
const { Client, GatewayIntentBits, Partials, Events } = require("discord.js");
const connectDB = require("./config/database");
const configProvider = require('./systems/core/configProvider');
const initProcessHandlers = require('./utils/core/processHandlers');
const loadEvents = require('./utils/core/eventLoader');
const dashboardServer = require('./systems/dashboard/server');

initProcessHandlers();
require('./utils/core/messageInterceptor')();

const intents = [
  GatewayIntentBits.Guilds,
  GatewayIntentBits.GuildMembers,
  GatewayIntentBits.GuildPresences,
  GatewayIntentBits.GuildInvites,
  GatewayIntentBits.GuildMessages,
  GatewayIntentBits.MessageContent,
  GatewayIntentBits.GuildVoiceStates,
  GatewayIntentBits.GuildModeration,
];

const client = new Client({ 
  intents,
  partials: [
    Partials.Channel, 
    Partials.Message, 
    Partials.Reaction, 
    Partials.GuildMember
  ],
  rest: {
    timeout: 60000
  }
});

const logger = require('./utils/core/logger');

logger.banner();

(async () => {
    try {
        await connectDB();
        
        await configProvider.initialize();
        logger.success("CONFIG", "Configuration loaded successfully");

        require('./systems/core/cronJobs')(client);
        logger.success("CRON", "All background cron jobs initialized");

        loadEvents(client);
        logger.success("EVENTS", "Event handlers registered successfully");

        client.on("error", (err) => {
          if (err.code === 10008 || err.code === 50035 || err.code === 50013 || err.code === 10003) {
            logger.warn("DISCORD", `Harmless API Error handled (${err.code}): ${err.message}`);
            return;
          }
          logger.error("DISCORD", "Client Error", err);
        });
        client.on("warn", (info) => logger.warn("DISCORD", info));
        client.on("shardError", (err) => logger.error("SHARD", "Shard Connection Error", err));

        dashboardServer.init(client);

        const { initLogs } = require('./systems/core/logsManager');
        initLogs(client);
        logger.success("LOGS", "Comprehensive Discord Logs System initialized (130 events)");

        const initProtection = require('./systems/protection');
        initProtection(client);
        logger.success("PROTECTION", "Anti-Nuke & Firewall Security System initialized");

        client.once(Events.ClientReady, () => {
          const azkarScheduler = require('./systems/azkar/scheduler');
          azkarScheduler.init(client);
          logger.success("AZKAR", "Azkar & Islamic Scheduler System initialized");
        });

        const loginWithRetry = async (retries = 10, delay = 5000) => {
          for (let attempt = 1; attempt <= retries; attempt++) {
            try {
              if (attempt > 1) {
                logger.info("BOOT", `Attempting Discord login (${attempt}/${retries})...`);
              }
              await client.login(process.env.DISCORD_TOKEN);
              logger.success("BOOT", `${client.user.username} has connected successfully!`);
              return;
            } catch (err) {
              logger.error("BOOT", `Discord login attempt ${attempt}/${retries} failed:`, err.message || err);
              if (attempt === retries) {
                logger.error("BOOT", "Maximum Discord login retries reached. Exiting...");
                process.exit(1);
              }
              logger.info("BOOT", `Retrying Discord login in ${delay / 1000} seconds...`);
              await new Promise((resolve) => setTimeout(resolve, delay));
              delay = Math.min(delay * 1.5, 30000);
            }
          }
        };

        await loginWithRetry();
    } catch (err) {
        logger.error("BOOT", "Critical startup failure", err);
        process.exit(1);
    }
})();
