const { PermissionFlagsBits } = require("discord.js");
const CommandUsage = require("../../models/users/CommandUsage");
const configProvider = require("../core/configProvider");

const SENSITIVE_LIMIT_DEFAULTS = {
  ban: 3,
  unban: 3,
  unbanall: 3,
  kick: 3,
  role: 3,
  prison: 3,
  unprison: 3,
};

const COMMAND_LIMIT_ALIASES = {
  rar: "role",
};

// In-memory cache: `${guildId}:${userId}:${commandName}:${dateKey}` -> count
const usageCache = new Map();

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeCommandName(commandName) {
  const lower = String(commandName || "").trim().toLowerCase();
  return COMMAND_LIMIT_ALIASES[lower] || lower;
}

function getAllCommandLimits() {
  const stored = configProvider.get("COMMAND_USAGE_LIMITS") || {};
  return { ...SENSITIVE_LIMIT_DEFAULTS, ...stored };
}

function getCommandLimit(commandName) {
  const cmd = normalizeCommandName(commandName);
  const stored = configProvider.get("COMMAND_USAGE_LIMITS") || {};
  if (Object.prototype.hasOwnProperty.call(stored, cmd)) {
    const val = Number(stored[cmd]);
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  }
  return Object.prototype.hasOwnProperty.call(SENSITIVE_LIMIT_DEFAULTS, cmd)
    ? SENSITIVE_LIMIT_DEFAULTS[cmd]
    : 0;
}

function isOwnerExempt(member) {
  if (!member) return false;
  const guild = member.guild;
  if (guild && member.id === guild.ownerId) return true;

  if (member.permissions && member.permissions.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  const ownerIds = configProvider.getArray("OWNER_ID") || [];
  if (ownerIds.includes(member.id)) return true;

  const botOwners = configProvider.getArray("BOT_OWNERS") || [];
  if (botOwners.includes(member.id)) return true;

  return false;
}

async function getUsageCount(guildId, userId, commandName) {
  const cmd = normalizeCommandName(commandName);
  const dateKey = getTodayKey();
  const cacheKey = `${guildId}:${userId}:${cmd}:${dateKey}`;

  if (usageCache.has(cacheKey)) {
    return usageCache.get(cacheKey);
  }

  try {
    const doc = await CommandUsage.findOne({ guildId, userId, commandName: cmd, dateKey }).lean();
    const count = doc ? doc.count : 0;
    usageCache.set(cacheKey, count);
    return count;
  } catch {
    return 0;
  }
}

async function checkCommandUsageLimit(member, commandName) {
  if (!member || !member.guild) return { allowed: true, limit: 0, used: 0 };
  if (isOwnerExempt(member)) return { allowed: true, limit: 0, used: 0 };

  const cmd = normalizeCommandName(commandName);
  const limit = getCommandLimit(cmd);
  if (limit <= 0) return { allowed: true, limit: 0, used: 0 };

  const used = await getUsageCount(member.guild.id, member.id, cmd);
  return {
    allowed: used < limit,
    limit,
    used,
    commandName: cmd,
  };
}

async function recordCommandUsage(member, commandName) {
  if (!member || !member.guild) return;
  if (isOwnerExempt(member)) return;

  const cmd = normalizeCommandName(commandName);
  const limit = getCommandLimit(cmd);
  if (limit <= 0) return;

  const guildId = member.guild.id;
  const userId = member.id;
  const dateKey = getTodayKey();
  const cacheKey = `${guildId}:${userId}:${cmd}:${dateKey}`;

  const current = await getUsageCount(guildId, userId, cmd);
  usageCache.set(cacheKey, current + 1);

  try {
    await CommandUsage.findOneAndUpdate(
      { guildId, userId, commandName: cmd, dateKey },
      { $inc: { count: 1 }, $set: { updatedAt: new Date() } },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (err) {
    console.error("[CommandUsageLimit] Failed to persist usage:", err.message);
  }
}

module.exports = {
  SENSITIVE_LIMIT_DEFAULTS,
  getAllCommandLimits,
  getCommandLimit,
  isOwnerExempt,
  checkCommandUsageLimit,
  recordCommandUsage,
};

