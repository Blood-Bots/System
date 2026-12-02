const CommandPermission = require('../../../models/protection/CommandPermission');

const permissionCache = new Map();

function cacheKey(guildId, userId, command) {
  return `${guildId}:${userId}:${command}`;
}

function clearPermissionCache() {
  permissionCache.clear();
}

async function hasCommandPermission(guildId, userId, command) {
  const key = cacheKey(guildId, userId, command);
  if (permissionCache.has(key)) {
    return permissionCache.get(key);
  }

  try {
    const entry = await CommandPermission.findOne({
      guild_id: guildId,
      user_id: userId,
      command,
    });
    const allowed = !!entry;
    permissionCache.set(key, allowed);
    return allowed;
  } catch (error) {
    console.error('Failed to check command permission:', error.message);
    return false;
  }
}

async function grantCommandPermission(guildId, userId, command) {
  await CommandPermission.findOneAndUpdate(
    { guild_id: guildId, user_id: userId, command },
    { guild_id: guildId, user_id: userId, command },
    { upsert: true, returnDocument: 'after' },
  );
  permissionCache.set(cacheKey(guildId, userId, command), true);
}

async function revokeCommandPermission(guildId, userId, command) {
  await CommandPermission.deleteOne({ guild_id: guildId, user_id: userId, command });
  permissionCache.delete(cacheKey(guildId, userId, command));
}

async function listCommandPermissions(guildId) {
  return CommandPermission.find({ guild_id: guildId }).sort({ user_id: 1, command: 1 });
}

async function grantCommandPermissions(guildId, userId, commands) {
  for (const command of commands) {
    await grantCommandPermission(guildId, userId, command);
  }
}

async function revokeCommandPermissions(guildId, userId, commands) {
  for (const command of commands) {
    await revokeCommandPermission(guildId, userId, command);
  }
}

async function getUserCommandPermissions(guildId, userId) {
  const rows = await CommandPermission.find({ guild_id: guildId, user_id: userId });
  return rows.map((row) => row.command);
}

module.exports = {
  clearPermissionCache,
  hasCommandPermission,
  grantCommandPermission,
  revokeCommandPermission,
  grantCommandPermissions,
  revokeCommandPermissions,
  getUserCommandPermissions,
  listCommandPermissions,
};
