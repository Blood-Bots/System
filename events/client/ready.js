const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
} = require("@discordjs/voice");
const logger = require('../../utils/core/logger');
const { initializeTicketPanel } = require('../../utils/panels/ticketPanelManager');
const { initializeApplyPanel } = require('../../utils/panels/applyPanelManager');
const { initializeAdsPanel } = require('../../utils/panels/adsPanelManager');
const { initializeStaffPanel } = require('../../utils/panels/staffPanelManager');
const { initializeResponsibilitiesPanel } = require('../../utils/panels/responsibilitiesPanelManager');
const { initializeGirlApplyPanel } = require('../../utils/panels/girlApplyPanelManager');
const { registerSlashCommands } = require('../../utils/core/registerSlashCommands');
const Giveaway = require('../../models/features/Giveaway');
const { endGiveaway } = require('../../utils/features/giveawayUtils');
const emojis = require('../../data/emojis');
const { EmbedBuilder, Events } = require("discord.js");
const { loadAliases } = require('../../handlers/commandHandler');
const { startPrisonChecker } = require('../../systems/moderation/prisonChecker');
const configProvider = require('../../systems/core/configProvider');
const { initInviteTracking } = require('../../utils/inviteTracker');
const { syncApplicationEmojis } = require('../../utils/core/emojiSync');
let voiceConnection = null;
async function connectToVoiceChannel(client) {
  try {
    const VOICE_CHANNEL_ID = configProvider.get("VOICE_CHANNEL_ID");
    if (!VOICE_CHANNEL_ID) return;
    const channel = await client.channels.fetch(VOICE_CHANNEL_ID);
    if (!channel || channel.type !== 2) {
      logger.error("VOICE", "Invalid voice channel ID: " + VOICE_CHANNEL_ID);
      return;
    }
    const existingConnection = getVoiceConnection(channel.guild.id);
    if (existingConnection && existingConnection.state.status !== 'Destroyed') {
      voiceConnection = existingConnection;
      return;
    }
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: false,
    });
    voiceConnection = connection;
    connection.on(VoiceConnectionStatus.Ready, () => {
      logger.success("VOICE", `Voice connected to channel: ${channel.name}`);
    });
    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          connection.reconnect(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Reconnect timeout")), 5000)
          ),
        ]);
        logger.success("VOICE", "Reconnected successfully");
      } catch (error) {
        logger.warn("VOICE", "Disconnected - will retry in 10 seconds");
        setTimeout(() => connectToVoiceChannel(client), 10000);
      }
    });
    connection.on(VoiceConnectionStatus.Destroyed, () => {
      logger.warn("VOICE", "Connection destroyed - will reconnect in 10 seconds");
      setTimeout(() => connectToVoiceChannel(client), 10000);
    });
    connection.on("error", (error) => {
      logger.error("VOICE", "Connection error", error);
      setTimeout(() => connectToVoiceChannel(client), 5000);
    });
  } catch (error) {
    console.error("[VOICE] Failed to connect:", error.message);
    setTimeout(() => connectToVoiceChannel(client), 5000);
  }
}
async function loadGiveaways(client) {
  try {
    const activeGiveaways = await Giveaway.find({ ended: false });
    if (activeGiveaways.length === 0) return;
    let scheduled = 0;
    let ended = 0;
    for (const g of activeGiveaways) {
      const timeLeft = g.endTime - Date.now();
      if (timeLeft <= 0) {
        await endGiveaway(client, g, g.messageId);
        ended++;
      } else if (timeLeft < 2147483647) {
        setTimeout(async () => {
          const giveaway = await Giveaway.findOne({ messageId: g.messageId });
          if (giveaway && !giveaway.ended) {
            await endGiveaway(client, giveaway, g.messageId);
          }
        }, timeLeft);
        scheduled++;
      }
    }
  } catch (error) {
    logger.error("GIVEAWAY", "Error starting giveaways", error);
  }
}
function startGiveawayScheduler(client) {
  setInterval(async () => {
    try {
      const now = Date.now();
      const endedGiveaways = await Giveaway.find({
        ended: false,
        endTime: { $lte: now },
      });
      if (endedGiveaways.length > 0) {
        logger.info("GIVEAWAY", `Found ${endedGiveaways.length} ended giveaways in periodic check.`);
        for (const g of endedGiveaways) {
          await endGiveaway(client, g, g.messageId);
        }
      }
    } catch (error) {
      logger.error("GIVEAWAY", "Scheduler Error", error);
    }
  }, 60 * 1000);
}
module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    logger.success("DISCORD", `${client.user.tag} is online and fully connected!`);
    syncApplicationEmojis(client)
      .catch(err => logger.warn("EMOJI_SYNC", `Application emoji sync error: ${err.message}`));
    require('../../systems/core/emojiSync').syncApplicationEmojis(client)
      .catch(err => logger.warn("EMOJI_SYNC", `SVG emoji sync error: ${err.message}`));
    require('../../systems/core/autoUpdater').startAutoUpdater(client);
    loadAliases()
      .catch(err => logger.error("ALIASES", "Failed to load command aliases", err));
    client.user.setPresence({
      activities: [
        {
          name: `${configProvider.get("SERVER_NAME_EN") || "Blood"}.`,
          type: 4,
        },
      ],
      status: "idle",
    });
    registerSlashCommands(client)
      .then(() => logger.success("SLASH COMMANDS", "All application (/) commands successfully registered"))
      .catch((error) => logger.error("SLASH COMMANDS", "Failed to register commands", error));
    Promise.all([
      initializeTicketPanel(client).then(success => success ? "Ticket" : null).catch(err => { logger.error("PANELS", "Error init TicketPanel", err); return null; }),
      initializeApplyPanel(client).then(success => success ? "Admin Apply" : null).catch(err => { logger.error("PANELS", "Error init ApplyPanel", err); return null; }),
      initializeGirlApplyPanel(client).then(success => success ? "Girls Apply" : null).catch(err => { logger.error("PANELS", "Error init GirlApplyPanel", err); return null; }),
      initializeAdsPanel(client).then(success => success ? "Ads" : null).catch(err => { logger.error("PANELS", "Error init AdsPanel", err); return null; }),
      initializeStaffPanel(client).then(success => success ? "Staff" : null).catch(err => { logger.error("PANELS", "Error init StaffPanel", err); return null; }),
      initializeResponsibilitiesPanel(client).then(success => success ? "Responsibilities" : null).catch(err => { logger.error("PANELS", "Error init ResponsibilitiesPanel", err); return null; })
    ]).then((results) => {
      const loaded = results.filter(Boolean);
      logger.success("PANELS", `All ${loaded.length} panels successfully loaded & active (${loaded.join(", ")})`);
    });
    loadGiveaways(client)
      .catch(err => logger.error("GIVEAWAYS", "Failed to load active giveaways", err));
    startGiveawayScheduler(client);
    connectToVoiceChannel(client)
      .then(() => logger.success("VOICE", "Voice channel connection established successfully"))
      .catch(err => logger.error("VOICE", "Failed to establish voice connection", err));
    initInviteTracking(client)
      .then(() => logger.success("INVITES", "Invite tracking initialized"))
      .catch(err => logger.error("INVITES", "Failed to init invite tracking", err));
    const {
      startVoiceSession,
      saveActiveVoiceSessions,
      scheduleDailyReset,
      checkAndPerformMissedResets,
    } = require('../../systems/core/statsSystem');
    checkAndPerformMissedResets();
    scheduleDailyReset();
    client.guilds.cache.forEach((guild) => {
      if (guild.voiceStates?.cache) {
        guild.voiceStates.cache.forEach((voiceState) => {
          if (
            voiceState.channelId &&
            voiceState.member &&
            voiceState.member.user &&
            !voiceState.member.user.bot &&
            voiceState.channelId !== guild.afkChannelId
          ) {
            startVoiceSession(voiceState.member.id, guild.id);
          }
        });
      }
    });
    setInterval(() => {
      saveActiveVoiceSessions();
    }, 5 * 1000);
    startPrisonChecker(client);
    logger.success("PRISON", "Prison checker system started successfully");

    require('../../systems/moderation/roleMonitorSystem').startRoleMonitor(client);

    const { startAutoTopMessage } = require('../../systems/automation/autoTopMessage');
    startAutoTopMessage(client);
    logger.success("STATS", "Auto Top Message system started successfully");

    const { initBoostNotifier } = require('../../systems/automation/boostNotifier');
    initBoostNotifier(client);

    const targetGuildId = process.env.GUILD_ID;
    const targetGuild = client.guilds.cache.get(targetGuildId);
    if (targetGuild) {
      setTimeout(async () => {
        logger.info("CACHE", `Priming member cache in the background for: ${targetGuild.name}...`);
        try {
          await targetGuild.members.fetch();
          logger.success("CACHE", `Member cache loaded for ${targetGuild.name} (${targetGuild.memberCount} members)`);
        } catch (err) {
          if (err.name === 'GatewayRateLimitError' || err.message?.includes('rate limited') || err.message?.includes('opcode 8')) {
            logger.warn("CACHE", `Member cache priming rate-limited by Discord Gateway. Members will be loaded on demand.`);
          } else {
            logger.warn("CACHE", `Could not prime member cache for ${targetGuild.name}: ${err.message || err}. Members will be loaded on demand.`);
          }
        }
      }, 5000);
    } else {
      logger.warn("CACHE", `Target guild ${targetGuildId} not found in client cache.`);
    }
    const { initializeTempVoice } = require('../../systems/automation/tempVoice');
    initializeTempVoice(client)
      .catch(err => logger.error("TEMP VOICE", "Failed to initialize temp voice system", err));

    const { setStatsClient } = require('../../systems/core/statsSystem');
    setStatsClient(client);

    const { startTicketInactivityChecker } = require('../../systems/tickets/ticketInactivityChecker');
    startTicketInactivityChecker(client);

    const { startGhostClaimChecker } = require('../../systems/tickets/ghostClaimChecker');
    startGhostClaimChecker(client);

    const { startUpdateNotifier } = require('../../utils/core/updateNotifier');
    startUpdateNotifier(client);
  },
};
