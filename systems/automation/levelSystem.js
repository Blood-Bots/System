const LevelConfig = require("../../models/features/LevelConfig");
const UserStats = require("../../models/users/UserStats");
const logger = require("../../utils/core/logger");
const configProvider = require("../core/configProvider");
const { t, getBotLang } = require("../../utils/core/i18n");

const DEFAULT_LEVEL_MESSAGE = t("general.level_default_msg", "ar");

const configCache = new Map();
const CACHE_TTL_MS = 30000;

function invalidateLevelConfigCache(guildId) {
  if (guildId) configCache.delete(guildId);
}

async function getLevelConfig(guildId) {
  const cached = configCache.get(guildId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const doc = await LevelConfig.findOne({ guildId }).lean().catch(() => null);
  configCache.set(guildId, { data: doc, ts: Date.now() });
  return doc;
}

function calculateChatLevel(totalMessages = 0) {
  const safe = Math.max(0, Number(totalMessages) || 0);
  return Math.floor(Math.sqrt(safe / 25));
}

function calculateVoiceLevel(totalVoiceMs = 0) {
  const totalMinutes = Math.floor(Math.max(0, Number(totalVoiceMs) || 0) / 60000);
  return Math.floor(Math.sqrt(totalMinutes / 15));
}

function formatLevelMessage(template, vars) {
  const lang = getBotLang(configProvider);
  return (template || t("general.level_default_msg", lang))
    .replace(/\{user\}/gi, `<@${vars.userId}>`)
    .replace(/\{username\}/gi, vars.username || t("general.level_member_fallback", lang))
    .replace(/\{level\}/gi, String(vars.level))
    .replace(/\{oldLevel\}/gi, String(vars.oldLevel))
    .replace(/\{type\}/gi, vars.typeLabel)
    .replace(/\{xp\}/gi, String(vars.xp))
    .replace(/\{server\}/gi, vars.serverName || t("general.level_server_fallback", lang));
}

async function checkAndProcessLevelUp(client, guildId, userId, statsDoc, sourceType) {
  if (!client || !guildId || !userId || !statsDoc) return;

  try {
    const config = await getLevelConfig(guildId);
    if (!config || !config.enabled) return;

    const newChatLevel = calculateChatLevel(statsDoc.messages?.total || 0);
    const newVoiceLevel = calculateVoiceLevel(statsDoc.voice?.total || 0);

    const prevChatLevel = statsDoc.chatLevel || 0;
    const prevVoiceLevel = statsDoc.voiceLevel || 0;

    let leveledUp = false;
    let newLevel = 0;
    let oldLevel = 0;
    let typeLabel = "";
    let xpValue = 0;

    const lang = getBotLang(configProvider);
    if (sourceType === "chat" && newChatLevel > prevChatLevel) {
      if (prevChatLevel === 0 && newChatLevel > 1) {
        const prevFromHistory = calculateChatLevel(Math.max(0, (statsDoc.messages?.total || 1) - 1));
        await UserStats.updateOne({ userId, guildId }, { $set: { chatLevel: newChatLevel } }).catch(() => {});
        if (prevFromHistory < newChatLevel) {
          leveledUp = true;
          newLevel = newChatLevel;
          oldLevel = prevFromHistory;
          typeLabel = t("general.level_chat_label", lang);
          xpValue = statsDoc.messages?.total || 0;
        }
      } else {
        leveledUp = true;
        newLevel = newChatLevel;
        oldLevel = prevChatLevel;
        typeLabel = t("general.level_chat_label", lang);
        xpValue = statsDoc.messages?.total || 0;
        await UserStats.updateOne({ userId, guildId }, { $set: { chatLevel: newChatLevel } }).catch(() => {});
      }
    } else if (sourceType === "voice" && newVoiceLevel > prevVoiceLevel) {
      if (prevVoiceLevel === 0 && newVoiceLevel > 1) {
        await UserStats.updateOne({ userId, guildId }, { $set: { voiceLevel: newVoiceLevel } }).catch(() => {});
      } else {
        leveledUp = true;
        newLevel = newVoiceLevel;
        oldLevel = prevVoiceLevel;
        typeLabel = t("general.level_voice_label", lang);
        xpValue = Math.floor((statsDoc.voice?.total || 0) / 60000);
        await UserStats.updateOne({ userId, guildId }, { $set: { voiceLevel: newVoiceLevel } }).catch(() => {});
      }
    }

    if (!leveledUp) return;

    const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) return;

    const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
    if (!member || member.user?.bot) return;

    if (config.channelId) {
      const targetChannel = guild.channels.cache.get(config.channelId) || await guild.channels.fetch(config.channelId).catch(() => null);
      if (targetChannel && targetChannel.isTextBased()) {
        const text = formatLevelMessage(config.messageText, {
          userId,
          username: member.displayName || member.user.username,
          level: newLevel,
          oldLevel,
          typeLabel,
          xp: xpValue,
          serverName: guild.name
        });
        await targetChannel.send({ content: text }).catch(() => {});
      }
    }

    const rewards = Array.isArray(config.rewards) ? config.rewards : [];
    if (rewards.length === 0) return;

    const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
    if (!botMember) return;

    for (const reward of rewards) {
      if (!reward || !reward.roleId || !reward.level) continue;

      const reqLevel = Number(reward.level);
      let qualified = false;

      if (reward.type === "chat") {
        qualified = newChatLevel >= reqLevel;
      } else if (reward.type === "voice") {
        qualified = newVoiceLevel >= reqLevel;
      } else if (reward.type === "both") {
        qualified = newChatLevel >= reqLevel && newVoiceLevel >= reqLevel;
      }

      if (!qualified) continue;
      if (member.roles.cache.has(reward.roleId)) continue;

      const role = guild.roles.cache.get(reward.roleId) || await guild.roles.fetch(reward.roleId).catch(() => null);
      if (role && !role.managed && botMember.roles.highest.position > role.position) {
        await member.roles.add(role, `Level ${reqLevel} (${reward.type}) reward`).catch(err => {
          logger.warn("LEVELS", `Failed to add reward role ${role.id} to ${userId}: ${err.message}`);
        });
      }
    }
  } catch (err) {
    logger.error("LEVELS", `Error in checkAndProcessLevelUp for ${userId}:`, err);
  }
}

module.exports = {
  DEFAULT_LEVEL_MESSAGE,
  calculateChatLevel,
  calculateVoiceLevel,
  invalidateLevelConfigCache,
  checkAndProcessLevelUp
};

