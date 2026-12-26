const { EventEmitter } = require('events');
const UserStats = require('../../../models/users/UserStats');
const logger = require('../../../utils/core/logger');
const { getLastWeeklyReset, getLastDailyReset, getLastMonthlyReset } = require('./statsTimeUtils');

const statsEmitter = new EventEmitter();
statsEmitter.setMaxListeners(0);
let statsClient = null;
function setStatsClient(client) {
  statsClient = client;
}
const userLastMessages = new Map();
const userMessageStepCounters = new Map();
const trackedMessageIds = new Set();
const ignoredMessageIds = new Set();
const MAX_ID_CACHE = 10000;

function markTrackedId(messageId) {
  if (!messageId) return;
  trackedMessageIds.add(messageId);
  if (trackedMessageIds.size > MAX_ID_CACHE) {
    const oldest = trackedMessageIds.keys().next().value;
    trackedMessageIds.delete(oldest);
  }
}

function markIgnoredId(messageId) {
  if (!messageId) return;
  ignoredMessageIds.add(messageId);
  if (ignoredMessageIds.size > MAX_ID_CACHE) {
    const oldest = ignoredMessageIds.keys().next().value;
    ignoredMessageIds.delete(oldest);
  }
}

async function untrackMessage(userId, guildId, messageId = null) {
  try {
    if (messageId) {
      if (ignoredMessageIds.has(messageId)) {
        ignoredMessageIds.delete(messageId);
        return;
      }
      if (trackedMessageIds.has(messageId)) {
        trackedMessageIds.delete(messageId);
      }
    }

    const stats = await UserStats.findOne({ userId, guildId });
    if (!stats || !stats.messages) return;

    let updateOps = { $inc: {} };

    if (stats.messages.total > 0) {
      updateOps.$inc["messages.total"] = -1;
    }
    if (stats.messages.monthly > 0) {
      updateOps.$inc["messages.monthly"] = -1;
    }
    if (stats.messages.daily > 0) {
      updateOps.$inc["messages.daily"] = -1;
    }
    if (stats.messages.weekly > 0) {
      updateOps.$inc["messages.weekly"] = -1;
    }

    if (Object.keys(updateOps.$inc).length > 0) {
      const updatedDoc = await UserStats.findOneAndUpdate(
        { userId, guildId },
        updateOps,
        { returnDocument: 'after' }
      );

      if (updatedDoc) {
        statsEmitter.emit('messageStatsUpdated', {
          userId,
          guildId,
          messages: updatedDoc.messages
        });
      }
    }
  } catch (error) {
    console.error("Error untracking message:", error);
  }
}

function isEmojiOrSymbolOnly(trimmedStr) {
  let cleaned = trimmedStr.replace(/<a?:[a-zA-Z0-9_]+:[0-9]+>/g, '').trim();
  cleaned = cleaned.replace(/\p{Extended_Pictographic}|\s|[.,?!:\-_;/@#$%^&*()=+\x3C\x3E[\]{}|~`'"\\]/gu, '');
  return cleaned.length === 0;
}

function parseArabicOrEnglishNumber(str) {
  const converted = str.replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x0660);
  if (/^\d+$/.test(converted)) {
    return parseInt(converted, 10);
  }
  return null;
}

const MESSAGE_COOLDOWN_MS = 2500;

async function isSpamOrDuplicate(userId, guildId, content, messageId) {
  if (!content) return true;
  const trimmed = content.trim();
  if (trimmed.length === 0) return true;

  const normContent = trimmed.toLowerCase();
  const now = Date.now();
  const key = `${guildId}:${userId}`;
  const last = userLastMessages.get(key) || {
    content: "",
    time: 0,
    lastCountedTime: 0,
    lastMessageId: null,
    history: [],
    tracked: false
  };

  const history = last.history || [];

  if (isEmojiOrSymbolOnly(trimmed)) {
    if (messageId) markIgnoredId(messageId);
    return true;
  }

  const numVal = parseArabicOrEnglishNumber(trimmed);
  if (numVal !== null) {
    if (messageId) markIgnoredId(messageId);
    userLastMessages.set(key, {
      ...last,
      time: now,
      lastMessageId: messageId,
      lastNumber: numVal
    });
    return true;
  }

  if (last.lastCountedTime && (now - last.lastCountedTime < MESSAGE_COOLDOWN_MS)) {
    if (messageId) markIgnoredId(messageId);
    return true;
  }

  if (last.content === normContent) {
    if (last.tracked) {
      last.tracked = false;
      if (last.lastMessageId) {
        markIgnoredId(last.lastMessageId);
      }
      await untrackMessage(userId, guildId, last.lastMessageId);
    }
    if (messageId) {
      markIgnoredId(messageId);
    }
    userLastMessages.set(key, {
      ...last,
      content: normContent,
      time: now,
      lastMessageId: messageId,
      tracked: false
    });
    return true;
  }

  if (history.length >= 2 && normContent === history[history.length - 2]) {
    if (messageId) markIgnoredId(messageId);
    return true;
  }

  if (/(.)\1{4,}/.test(trimmed)) {
    if (messageId) markIgnoredId(messageId);
    return true;
  }

  if (/^[bcdfghjklmnpqrstvwxyz]{6,}$/i.test(trimmed.replace(/\s/g, ''))) {
    if (messageId) markIgnoredId(messageId);
    return true;
  }

  if (trimmed.length <= 2 && (now - last.time < 3000)) {
    if (messageId) markIgnoredId(messageId);
    return true;
  }

  const newHistory = [...history.slice(-4), normContent];
  userLastMessages.set(key, {
    content: normContent,
    time: now,
    lastCountedTime: now,
    lastMessageId: messageId,
    history: newHistory,
    tracked: true
  });

  return false;
}

async function trackMessage(userId, guildId, content = "", messageId = null, channelId = null) {
  try {
    const configProvider = require('../configProvider');
    if (channelId) {
      const ignoredChannels = configProvider.getArray("SALARY_IGNORED_CHANNELS") || [];
      if (ignoredChannels.includes(String(channelId))) {
        if (messageId) markIgnoredId(messageId);
        return;
      }
    }

    if (content && (await isSpamOrDuplicate(userId, guildId, content, messageId))) {
      return;
    }

    const messagesPerCount = Math.max(1, parseInt(configProvider.get("SALARY_MESSAGES_PER_COUNT", "1"), 10) || 1);
    if (messagesPerCount > 1) {
      const stepKey = `${guildId}:${userId}`;
      const currentStep = (userMessageStepCounters.get(stepKey) || 0) + 1;
      if (currentStep < messagesPerCount) {
        userMessageStepCounters.set(stepKey, currentStep);
        if (messageId) markIgnoredId(messageId);
        return;
      }
      userMessageStepCounters.set(stepKey, 0);
    }

    if (messageId) {
      markTrackedId(messageId);
    }

    const nowTime = Date.now();
    const now = new Date(nowTime);
    const key = `${guildId}:${userId}`;
    const { userCache } = require("../../../utils/core/cache");

    let cached = userCache.get(key);
    if (!cached) {
      const stats = await UserStats.findOne({ userId, guildId }).lean();
      cached = {
        lastResetDate: stats?.messages?.lastResetDate ? new Date(stats.messages.lastResetDate) : null,
        lastWeeklyResetDate: stats?.messages?.lastWeeklyResetDate ? new Date(stats.messages.lastWeeklyResetDate) : null,
        lastMonthlyResetDate: stats?.messages?.lastMonthlyResetDate ? new Date(stats.messages.lastMonthlyResetDate) : null,
      };
      userCache.set(key, cached);
    }

    const lastMonthlyResetPoint = getLastMonthlyReset(now);
    const lastWeeklyResetPoint = getLastWeeklyReset(now);
    const lastDailyResetPoint = getLastDailyReset(now);

    let updateOps = {
      $inc: {
        "messages.total": 1,
        "messages.monthly": 1,
        "messages.daily": 1,
        "messages.weekly": 1,
      },
      $set: { lastMessageDate: now },
      $setOnInsert: {
        "voice.total": 0,
        "voice.monthly": 0,
        "voice.lastMonthly": 0,
        "voice.daily": 0,
        "voice.lastDaily": 0,
        "voice.weekly": 0,
        "voice.lastResetDate": now,
        "voice.lastWeeklyResetDate": now,
        "voice.lastMonthlyResetDate": now,
        points: 0,
      },
    };

    if (!cached.lastResetDate) {
      updateOps.$set["messages.lastResetDate"] = now;
      cached.lastResetDate = now;
    } else {
      const storedLastDaily = cached.lastResetDate.getTime();
      if (lastDailyResetPoint > storedLastDaily) {
        const previousStats = await UserStats.findOne({ userId, guildId }).select({ 'messages.daily': 1 }).lean();
        updateOps.$set["messages.lastDaily"] = previousStats?.messages?.daily || 0;
        updateOps.$set["messages.daily"] = 1;
        delete updateOps.$inc["messages.daily"];
        updateOps.$set["messages.lastResetDate"] = now;
        cached.lastResetDate = now;
      }
    }

    if (!cached.lastWeeklyResetDate) {
      updateOps.$set["messages.lastWeeklyResetDate"] = now;
      cached.lastWeeklyResetDate = now;
    } else {
      const storedLastWeekly = cached.lastWeeklyResetDate.getTime();
      if (lastWeeklyResetPoint > storedLastWeekly) {
        updateOps.$set["messages.weekly"] = 1;
        delete updateOps.$inc["messages.weekly"];
        updateOps.$set["messages.lastWeeklyResetDate"] = now;
        cached.lastWeeklyResetDate = now;
      }
    }

    if (!cached.lastMonthlyResetDate) {
      updateOps.$set["messages.lastMonthlyResetDate"] = now;
      cached.lastMonthlyResetDate = now;
    } else {
      const storedLastMonthly = cached.lastMonthlyResetDate.getTime();
      if (lastMonthlyResetPoint > storedLastMonthly) {
        const previousStats = await UserStats.findOne({ userId, guildId }).select({ 'messages.monthly': 1 }).lean();
        updateOps.$set["messages.lastMonthly"] = previousStats?.messages?.monthly || 0;
        updateOps.$set["messages.monthly"] = 1;
        delete updateOps.$inc["messages.monthly"];
        updateOps.$set["messages.lastMonthlyResetDate"] = now;
        cached.lastMonthlyResetDate = now;
      }
    }

    userCache.set(key, cached);

    const updatedDoc = await UserStats.findOneAndUpdate({ userId, guildId }, updateOps, {
      upsert: true,
      returnDocument: 'after',
    });

    if (updatedDoc) {
      const payload = {
        userId,
        guildId,
        messages: updatedDoc.messages
      };

      statsEmitter.emit('messageStatsUpdated', payload);

      if (statsClient) {
        const { checkAndProcessLevelUp } = require('../../automation/levelSystem');
        checkAndProcessLevelUp(statsClient, guildId, userId, updatedDoc, 'chat').catch(() => {});
      }
    }
  } catch (error) {
    console.error("Error tracking message:", error);
  }
}

async function trackVoice(userId, guildId, durationMs) {
  if (durationMs <= 0) return;

  try {
    const now = new Date();
    let stats = await UserStats.findOne({ userId, guildId });

    const lastMonthlyResetPoint = getLastMonthlyReset(now);
    const lastWeeklyResetPoint = getLastWeeklyReset(now);
    const lastDailyResetPoint = getLastDailyReset(now);

    let updateOps = {
      $inc: {
        "voice.total": durationMs,
        "voice.monthly": durationMs,
        "voice.daily": durationMs,
        "voice.weekly": durationMs,
      },
      $set: { lastVoiceDate: now },
      $setOnInsert: {
        "messages.total": 0,
        "messages.monthly": 0,
        "messages.lastMonthly": 0,
        "messages.daily": 0,
        "messages.lastDaily": 0,
        "messages.weekly": 0,
        "messages.lastResetDate": now,
        "messages.lastWeeklyResetDate": now,
        "messages.lastMonthlyResetDate": now,
        "voice.lastResetDate": now,
        "voice.lastWeeklyResetDate": now,
        "voice.lastMonthlyResetDate": now,
        points: 0,
      },
    };

    if (stats) {
      delete updateOps.$setOnInsert;
      const lastDaily = stats.voice?.lastResetDate;
      if (!lastDaily) {
        updateOps.$set["voice.lastResetDate"] = now;
      } else {
        const storedLastDaily = new Date(lastDaily).getTime();
        if (lastDailyResetPoint > storedLastDaily) {
          updateOps.$set["voice.lastDaily"] = stats.voice?.daily || 0;
          updateOps.$set["voice.daily"] = durationMs;
          delete updateOps.$inc["voice.daily"];
          updateOps.$set["voice.lastResetDate"] = now;
        }
      }

      const lastWeekly = stats.voice?.lastWeeklyResetDate;
      if (!lastWeekly) {
        updateOps.$set["voice.lastWeeklyResetDate"] = now;
      } else {
        const storedLastWeekly = new Date(lastWeekly).getTime();
        if (lastWeeklyResetPoint > storedLastWeekly) {
          updateOps.$set["voice.weekly"] = durationMs;
          delete updateOps.$inc["voice.weekly"];
          updateOps.$set["voice.lastWeeklyResetDate"] = now;
        }
      }

      const lastMonthly = stats.voice?.lastMonthlyResetDate;
      if (!lastMonthly) {
        updateOps.$set["voice.lastMonthlyResetDate"] = now;
      } else {
        const storedLastMonthly = new Date(lastMonthly).getTime();
        if (lastMonthlyResetPoint > storedLastMonthly) {
          updateOps.$set["voice.lastMonthly"] = stats.voice?.monthly || 0;
          updateOps.$set["voice.monthly"] = durationMs;
          delete updateOps.$inc["voice.monthly"];
          updateOps.$set["voice.lastMonthlyResetDate"] = now;
        }
      }
    }

    const updatedVoiceDoc = await UserStats.findOneAndUpdate({ userId, guildId }, updateOps, {
      upsert: true,
      returnDocument: 'after',
    });

    if (updatedVoiceDoc && statsClient) {
      const { checkAndProcessLevelUp } = require('../../automation/levelSystem');
      checkAndProcessLevelUp(statsClient, guildId, userId, updatedVoiceDoc, 'voice').catch(() => {});
    }
  } catch (error) {
    console.error("Error tracking voice:", error);
  }
}

async function addPoints(userId, guildId, amount = 1, options = {}) {
  try {
    const stats = await UserStats.findOneAndUpdate(
      { userId, guildId },
      { $inc: { points: amount } },
      { upsert: true, returnDocument: 'after' }
    );
    if (!options?.allowNegative && typeof stats?.points === "number" && stats.points < 0) {
      stats.points = 0;
      await stats.save().catch(() => {});
    }
    return stats.points;
  } catch (error) {
    console.error("Error adding points:", error);
    return null;
  }
}

module.exports = { trackMessage, untrackMessage, trackVoice, addPoints, setStatsClient, statsEmitter };
