const Blacklist = require('../../models/moderation/Blacklist');
const logger = require('../../utils/core/logger');

const blacklistCache = new Set();
const expirationMap = new Map();
let isInitialized = false;

async function initializeCache() {
  if (isInitialized) return;
  try {
    const entries = await Blacklist.find({});
    const now = Date.now();
    for (const entry of entries) {
      if (entry.expiresAt && now > entry.expiresAt.getTime()) {
        await Blacklist.deleteOne({ userId: entry.userId });
      } else {
        blacklistCache.add(entry.userId);
        if (entry.expiresAt) {
          expirationMap.set(entry.userId, entry.expiresAt.getTime());
        }
      }
    }
    isInitialized = true;
  } catch (error) {
    logger.error("BLACKLIST", "Error initializing blacklist cache", error);
  }
}

async function addToBlacklist(
  userId,
  adminId,
  reason = "No reason provided",
  duration = null
) {
  let expiresAt = null;

  if (duration) {
    const timeMatch = duration.match(/^(\d+)([smhd])$/);
    if (timeMatch) {
      const value = parseInt(timeMatch[1]);
      const unit = timeMatch[2];
      let ms = 0;
      switch (unit) {
        case "s":
          ms = value * 1000;
          break;
        case "m":
          ms = value * 60 * 1000;
          break;
        case "h":
          ms = value * 60 * 60 * 1000;
          break;
        case "d":
          ms = value * 24 * 60 * 60 * 1000;
          break;
      }
      expiresAt = new Date(Date.now() + ms);
    }
  }

  await Blacklist.findOneAndUpdate(
    { userId },
    {
      userId,
      adminId,
      reason,
      timestamp: new Date(),
      expiresAt,
      durationString: duration || "Permanent",
    },
    { upsert: true, returnDocument: 'after' }
  );

  blacklistCache.add(userId);
  if (expiresAt) {
    expirationMap.set(userId, expiresAt.getTime());
  } else {
    expirationMap.delete(userId);
  }
}

async function removeFromBlacklist(userId) {
  const result = await Blacklist.deleteOne({ userId });
  blacklistCache.delete(userId);
  expirationMap.delete(userId);
  return result.deletedCount > 0;
}

async function isBlacklisted(userId) {
  if (!isInitialized) {
    await initializeCache();
  }

  if (!blacklistCache.has(userId)) return false;

  const expiresAt = expirationMap.get(userId);
  if (expiresAt && Date.now() > expiresAt) {
    blacklistCache.delete(userId);
    expirationMap.delete(userId);
    await Blacklist.deleteOne({ userId });
    return false;
  }

  return true;
}

async function getBlacklistEntry(userId) {
  if (!isInitialized) {
    await initializeCache();
  }

  if (!blacklistCache.has(userId)) return null;

  const expiresAt = expirationMap.get(userId);
  if (expiresAt && Date.now() > expiresAt) {
    blacklistCache.delete(userId);
    expirationMap.delete(userId);
    await Blacklist.deleteOne({ userId });
    return null;
  }

  return await Blacklist.findOne({ userId });
}

module.exports = {
  addToBlacklist,
  removeFromBlacklist,
  isBlacklisted,
  getBlacklistEntry,
};
