const UserStats = require('../../../models/users/UserStats');
const logger = require('../../../utils/core/logger');
const { voiceJoinTimes } = require('./statsSessions');

async function getTopPoints(guildId, limit = 10) {
  try {
    const currentGuildId = String(guildId || '').trim();
    if (!/^\d{17,20}$/.test(currentGuildId)) return [];
    const topUsers = await UserStats.find({ guildId: { $eq: currentGuildId }, points: { $gt: 0 } })
      .sort({ points: -1 })
      .limit(limit)
      .lean()
      .exec();
    return topUsers;
  } catch (error) {
    console.error("Error getting top points:", error);
    return [];
  }
}

const topUsersCache = new Map();
const TOP_USERS_CACHE_TTL = 15 * 1000; // 15s cache

async function getTopUsers(
  guildId,
  type = "messages",
  period = "total",
  limit = 10
) {
  try {
    const currentGuildId = String(guildId || '').trim();
    if (!/^\d{17,20}$/.test(currentGuildId)) return [];

    const cacheKey = `${currentGuildId}:${type}:${period}:${limit}`;
    const cached = topUsersCache.get(cacheKey);
    if (cached && (Date.now() - cached.time < TOP_USERS_CACHE_TTL)) {
      return cached.data;
    }

    const sortField = `${type}.${period}`;
    const topUsers = await UserStats.find({ guildId: { $eq: currentGuildId }, [sortField]: { $gt: 0 } })
      .select({ userId: 1, [sortField]: 1 })
      .sort({ [sortField]: -1 })
      .limit(limit)
      .lean()
      .exec();

    if (type === "voice") {
      const now = Date.now();
      topUsers.forEach((user) => {
        if (voiceJoinTimes.has(user.userId)) {
          const session = voiceJoinTimes.get(user.userId);
          if (session.guildId === currentGuildId && !period.startsWith('last')) {
            const liveDuration = now - session.startTime;
            if (!user.voice) user.voice = {};
            user.voice[period] = (user.voice[period] || 0) + liveDuration;
          }
        }
      });
      topUsers.sort((a, b) => (b.voice?.[period] || 0) - (a.voice?.[period] || 0));
    }

    topUsersCache.set(cacheKey, { time: Date.now(), data: topUsers });
    return topUsers;
  } catch (error) {
    console.error("Error getting top users:", error);
    return [];
  }
}

async function getUserRank(
  userId,
  guildId,
  type = "messages",
  period = "total"
) {
  try {
    const currentGuildId = String(guildId || '').trim();
    if (!/^\d{17,20}$/.test(currentGuildId)) return { rank: 0, stats: null };
    const sortField = `${type}.${period}`;

    const userStatsDocs = await UserStats.findOne({ userId, guildId: { $eq: currentGuildId } }).lean();
    if (!userStatsDocs) return { rank: 0, stats: null };

    const userStats = { ...userStatsDocs };

    if (voiceJoinTimes.has(userId)) {
      const session = voiceJoinTimes.get(userId);
      if (session.guildId === currentGuildId && !period.startsWith('last')) {
        const liveDuration = Date.now() - session.startTime;
        if (userStats.voice) {
          userStats.voice.total = (userStats.voice.total || 0) + liveDuration;
          userStats.voice.monthly = (userStats.voice.monthly || 0) + liveDuration;
          userStats.voice.weekly = (userStats.voice.weekly || 0) + liveDuration;
          userStats.voice.daily = (userStats.voice.daily || 0) + liveDuration;
        }
      }
    }

    const value = userStats[type][period];

    const rank =
      (await UserStats.countDocuments({
        guildId: { $eq: currentGuildId },
        [sortField]: { $gt: value },
      })) + 1;

    return { rank, stats: userStats };
  } catch (error) {
    console.error("Error getting user rank:", error);
    return { rank: 0, stats: null };
  }
}

module.exports = { getTopPoints, getTopUsers, getUserRank };
