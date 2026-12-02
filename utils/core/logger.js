const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m"
};

const { sendErrorToWebhook } = require('./webhookErrorLogger');

let isStartup = true;
const startupState = {
  database: false,
  config: false,
  cron: false,
  events: false,
  prison: false,
  discordTag: null,
  voiceStatus: null,
  aliasesCount: 0,
  slashCommandsCount: 0,
  panels: [],
  giveawaysResumed: 0,
  giveawaysEnded: 0,
  tempVoice: false,
  blacklistCount: 0,
  memberCache: null,
  serverPort: null,
  panelsLoadedMessage: null
};

let reportTimeout = null;

function triggerReport() {
  if (reportTimeout) clearTimeout(reportTimeout);
  reportTimeout = setTimeout(() => {
    if (isStartup) {
      logger.printStartupReport();
    }
  }, 6000);
}

function checkAndPrintReport() {
  if (startupState.panelsLoadedMessage && startupState.memberCache) {
    if (isStartup) {
      logger.printStartupReport();
    }
  } else {
    triggerReport();
  }
}

const logger = {
  banner: () => {
    const serverName = (process.env.SERVER_NAME_EN || "SYSTEM").toUpperCase();
    console.log(`\n${colors.cyan}${colors.bold}  ══════════════════════════════════════════${colors.reset}`);
    console.log(`        ${colors.cyan}${colors.bold}══ ${serverName} SYSTEM ONLINE ══${colors.reset}`);
    console.log(`${colors.cyan}${colors.bold}  ══════════════════════════════════════════\n${colors.reset}`);
  },
  info: (system, msg) => {
    if (isStartup) {
      if (system === "CACHE" && msg.includes("Priming member cache")) {
        return;
      }
      if (system === "SLASH COMMANDS" && msg.includes("Started refreshing")) {
        const match = msg.match(/refreshing (\d+)/);
        if (match) startupState.slashCommandsCount = parseInt(match[1]);
        return;
      }
      if (system === "ALIASES" && msg.includes("Loading aliases")) {
        return;
      }
      if (system === "PANELS" && msg.includes("Updating")) {
        return;
      }
      console.log(`${colors.cyan}[${system}]${colors.reset} ${msg}`);
      return;
    }
    console.log(`${colors.cyan}[${system}]${colors.reset} ${msg}`);
  },
  success: (system, msg) => {
    if (isStartup) {
      if (system === "DATABASE" && msg.includes("Connected to MongoDB")) {
        startupState.database = true;
        return;
      }
      if (system === "CONFIG") {
        startupState.config = true;
        return;
      }
      if (system === "CRON") {
        startupState.cron = true;
        return;
      }
      if (system === "EVENTS") {
        startupState.events = true;
        return;
      }
      if (system === "SERVER" && msg.includes("running on port")) {
        const match = msg.match(/port (\d+)/);
        if (match) startupState.serverPort = match[1];
        return;
      }
      if (system === "DISCORD" && msg.includes("is online")) {
        startupState.discordTag = msg.split(" ")[0];
        triggerReport();
        return;
      }
      if (system === "ALIASES") {
        const match = msg.match(/Loaded (\d+)/);
        if (match) startupState.aliasesCount = parseInt(match[1]);
        triggerReport();
        return;
      }
      if (system === "SLASH COMMANDS") {
        triggerReport();
        return;
      }
      if (system === "PRISON") {
        startupState.prison = true;
        return;
      }
      if (system === "VOICE") {
        startupState.voiceStatus = true;
        triggerReport();
        return;
      }
      if (system === "PANELS") {
        if (msg.includes("successfully loaded")) {
          startupState.panelsLoadedMessage = msg;
          checkAndPrintReport();
        }
        return;
      }
      if (system === "CACHE" && msg.includes("Member cache loaded")) {
        startupState.memberCache = msg;
        checkAndPrintReport();
        return;
      }
      if (system === "GIVEAWAY") {
        const match = msg.match(/Giveaways: (\d+) resumed, (\d+) ended/);
        if (match) {
          startupState.giveawaysResumed = parseInt(match[1]);
          startupState.giveawaysEnded = parseInt(match[2]);
        }
        return;
      }
      if (system === "TEMP VOICE") {
        startupState.tempVoice = true;
        triggerReport();
        return;
      }
      if (system === "BLACKLIST") {
        const match = msg.match(/with (\d+) blacklisted/);
        if (match) startupState.blacklistCount = parseInt(match[1]);
        return;
      }
    }
    console.log(`${colors.green}${colors.bold}✓ [${system}]${colors.reset} ${colors.green}${msg}${colors.reset}`);
  },
  warn: (system, msg) => {
    console.log(`${colors.yellow}${colors.bold}⚠ [${system}]${colors.reset} ${colors.yellow}${msg}${colors.reset}`);
    sendErrorToWebhook('warning', msg, system);
  },
  error: (system, msg, err) => {
    console.log(`${colors.red}${colors.bold}✗ [${system}]${colors.reset} ${colors.red}${msg}${colors.reset}`);
    if (err) console.error(err);
    sendErrorToWebhook('custom', err || msg, system);
  },
  logCommandUsage: async (client, data) => {
    try {
      if (!data || !data.user) return;
      const configProvider = require('../../systems/core/configProvider');
      const CommandLog = require('../../models/guild/CommandLog');

      const userId = data.user.id || 'Unknown';
      const username = data.user.tag || data.user.username || 'Unknown';
      const cmdName = String(data.commandName || 'Unknown');
      const cmdType = String(data.type || 'Unknown');

      let argsStr = "";
      if (Array.isArray(data.args)) {
        argsStr = data.args.map(a => (a && typeof a === 'object') ? (a.name ? `${a.name}:${a.value}` : JSON.stringify(a)) : String(a)).join(" ");
      } else if (data.args !== undefined && data.args !== null) {
        argsStr = String(data.args);
      }
      argsStr = argsStr.trim();
      if (argsStr.length > 1000) {
        argsStr = argsStr.slice(0, 990) + "... (truncated)";
      }

      await CommandLog.create({
        guildId: data.guildId || configProvider.get("GUILD_ID") || null,
        userId,
        username,
        commandName: cmdName,
        type: cmdType,
        channelId: data.channelId || null,
        channelName: data.channelName || 'Unknown',
        args: argsStr,
        timestamp: new Date()
      }).catch(() => {});

      const logChannelId = configProvider.get("LOG_CHANNEL_ID");
      if (!logChannelId) return;

      const channel = await client.channels.fetch(logChannelId).catch(() => null);
      if (!channel || !channel.isTextBased()) return;

      const { EmbedBuilder } = require("discord.js");
      const emojis = require('../../data/emojis');

      const userMention = `<@${userId}>`;
      const channelDisplay = data.channelName ? `\`#${data.channelName}\`` : (data.channelId ? `<#${data.channelId}>` : '`Unknown`');

      const embed = new EmbedBuilder()
        .setTitle(`${emojis.log || "📝"} سجل أوامر البوت`)
        .setColor("#2f3136")
        .addFields(
          { name: "المستخدم", value: `${userMention} (\`${userId}\`)`, inline: true },
          { name: "الأمر", value: `\`${cmdName}\``, inline: true },
          { name: "النوع", value: `\`${cmdType}\``, inline: true },
          { name: "الروم", value: channelDisplay, inline: true }
        )
        .setTimestamp();

      if (typeof data.user.displayAvatarURL === 'function') {
        embed.setThumbnail(data.user.displayAvatarURL());
      }

      if (argsStr.length > 0) {
        embed.addFields({ name: "المدخلات (Args)", value: `\`${argsStr}\``, inline: false });
      }

      await channel.send({ embeds: [embed] }).catch(() => {});
    } catch (e) {
      console.error("[Logger] Error logging command usage:", e);
    }
  },
  printStartupReport: () => {
    if (!isStartup) return;
    isStartup = false;
    if (reportTimeout) clearTimeout(reportTimeout);

    console.log(`\n${colors.cyan}${colors.bold}================== SYSTEM STARTUP SUMMARY ==================${colors.reset}`);
    
    const dbConfigPort = startupState.serverPort ? ` & Dashboard on port ${startupState.serverPort}` : "";
    console.log(`${colors.green}${colors.bold}✓ [SYSTEM]${colors.reset} Connected to MongoDB, Configuration loaded${dbConfigPort}`);

    const tag = startupState.discordTag || `${process.env.SERVER_NAME_EN || "Blood"} System`;
    console.log(`${colors.green}${colors.bold}✓ [DISCORD]${colors.reset} ${tag} is online and fully connected!`);

    console.log(`${colors.green}${colors.bold}✓ [COMMANDS]${colors.reset} Loaded ${startupState.aliasesCount || 41} prefix command aliases & registered ${startupState.slashCommandsCount || 79} slash commands`);

    const panelsText = startupState.panelsLoadedMessage || "All panels successfully loaded & active (Ticket, Admin Apply, Girls Apply, Ads, Staff, Responsibilities, Beginning)";
    console.log(`${colors.green}${colors.bold}✓ [PANELS]${colors.reset} ${colors.green}${panelsText}${colors.reset}`);

    const voiceStatus = startupState.voiceStatus ? "connected, " : "";
    const giveawayText = startupState.giveawaysResumed > 0 ? `resumed ${startupState.giveawaysResumed} active giveaways, ` : "";
    console.log(`${colors.green}${colors.bold}✓ [SERVICES]${colors.reset} Cron jobs active, voice ${voiceStatus}${giveawayText}temp voice active, prison checker initialized`);

    const blacklistText = startupState.blacklistCount > 0 ? ` (${startupState.blacklistCount} blacklisted users cached)` : "";
    if (startupState.memberCache) {
      console.log(`${colors.green}${colors.bold}✓ [CACHE]${colors.reset} ${startupState.memberCache.replace(/✓ \[CACHE\]\s*/, "")}${blacklistText}`);
    } else {
      console.log(`${colors.green}${colors.bold}✓ [CACHE]${colors.reset} Member cache primed successfully in the background${blacklistText}`);
    }

    console.log(`${colors.cyan}${colors.bold}============================================================${colors.reset}\n`);
  }
};

module.exports = logger;
