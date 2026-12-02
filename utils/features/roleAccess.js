const { PermissionFlagsBits } = require("discord.js");
const configProvider = require('../../systems/core/configProvider');

const COMMAND_PERMISSIONS = {
  role: PermissionFlagsBits.ManageRoles,
  clear: PermissionFlagsBits.ManageMessages,
  lock: PermissionFlagsBits.ManageChannels,
  unlock: PermissionFlagsBits.ManageChannels,
  timeout: PermissionFlagsBits.ModerateMembers,
  untimeout: PermissionFlagsBits.ModerateMembers,
  move: PermissionFlagsBits.MoveMembers,
  nickname: PermissionFlagsBits.ManageNicknames,
  warn: PermissionFlagsBits.ManageMessages,
  removewarn: PermissionFlagsBits.ManageMessages,
  mute: PermissionFlagsBits.MuteMembers,
  unmute: PermissionFlagsBits.MuteMembers,
  mutevoice: PermissionFlagsBits.MuteMembers,
  unmutevoice: PermissionFlagsBits.MuteMembers,
  kick: PermissionFlagsBits.KickMembers,
  ban: PermissionFlagsBits.BanMembers,
  unban: PermissionFlagsBits.BanMembers,
  unbanall: PermissionFlagsBits.BanMembers,
  prison: PermissionFlagsBits.ManageRoles,
  unprison: PermissionFlagsBits.ManageRoles,
  slowmode: PermissionFlagsBits.ManageChannels,
  slowmod: PermissionFlagsBits.ManageChannels,
  show: PermissionFlagsBits.ManageChannels,
  hide: PermissionFlagsBits.ManageChannels,
  "show-all": PermissionFlagsBits.ManageChannels,
  "hide-all": PermissionFlagsBits.ManageChannels,
  createrole: PermissionFlagsBits.ManageRoles,
  roleicon: PermissionFlagsBits.ManageRoles,
  inrole: PermissionFlagsBits.ManageRoles,
  addemoji: PermissionFlagsBits.ManageGuildExpressions || PermissionFlagsBits.ManageEmojisAndStickers,
  addsticker: PermissionFlagsBits.ManageGuildExpressions || PermissionFlagsBits.ManageEmojisAndStickers,
  come: PermissionFlagsBits.Administrator,
  dm: PermissionFlagsBits.Administrator,
  say: PermissionFlagsBits.Administrator,
  bots: PermissionFlagsBits.Administrator,
  setlevel: PermissionFlagsBits.Administrator,
  managepoints: PermissionFlagsBits.Administrator,
  resetinvites: PermissionFlagsBits.Administrator,
  "reset-message": PermissionFlagsBits.Administrator,
  "reset-points": PermissionFlagsBits.Administrator,
  resetwarns: PermissionFlagsBits.Administrator,
  "t-roles": PermissionFlagsBits.ManageRoles,
  rar: PermissionFlagsBits.ManageRoles,
  rolemultiple: PermissionFlagsBits.ManageRoles,
  who: [PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.BanMembers],
  "مين": [PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.BanMembers],
  "من": [PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.BanMembers],
};

function hasBypass(member) {
  if (!member) return false;
  if (member.guild?.ownerId && member.id === member.guild.ownerId) return true;

  if (member.permissions?.has && member.permissions.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  return false;
}

function memberHasAnyRole(member, roleIds) {
  if (!member || !roleIds || roleIds.length === 0) return false;
  if (Array.isArray(member.roles)) {
    return roleIds.some((id) => member.roles.includes(id));
  }
  const cache = member.roles?.cache;
  if (!cache) return false;
  return roleIds.some((id) => cache.has(id));
}

function hasPermissionForCommand(member, commandName) {
  const perms = COMMAND_PERMISSIONS[commandName];
  if (!perms) return false;
  if (Array.isArray(perms)) {
    return perms.some((p) => Boolean(member?.permissions?.has?.(p)));
  }
  return Boolean(member?.permissions?.has?.(perms));
}

function hasCommandAccess(member, commandName) {
  if (!member) return false;
  if (hasBypass(member)) return true;

  const normalizedName = String(commandName || '').toLowerCase();

  const cmdConfig = configProvider.get(`CMD_CONFIG_${normalizedName}`) || {};
  const cmdEnabledRoles = Array.isArray(cmdConfig.enabledRoles) ? cmdConfig.enabledRoles : [];
  const cmdDisabledRoles = Array.isArray(cmdConfig.disabledRoles) ? cmdConfig.disabledRoles : [];

  if (cmdDisabledRoles.length > 0 && memberHasAnyRole(member, cmdDisabledRoles)) {
    return false;
  }

  if (cmdEnabledRoles.length > 0 && memberHasAnyRole(member, cmdEnabledRoles)) {
    return true;
  }

  const allCommandRoles = configProvider.get("COMMAND_ROLE_IDS") || {};
  const legacyRoleIds = allCommandRoles[normalizedName] || allCommandRoles[commandName] || [];
  if (Array.isArray(legacyRoleIds) && legacyRoleIds.length > 0 && memberHasAnyRole(member, legacyRoleIds)) {
    return true;
  }

  if (cmdEnabledRoles.length > 0) {
    return false;
  }

  return hasPermissionForCommand(member, normalizedName);
}

function getEffectiveHighestPosition(member) {
  if (!member) return 0;
  if (member.guild?.ownerId && member.id === member.guild.ownerId) return Infinity;
  const globalBypass = configProvider.getArray("GLOBAL_BYPASS_ROLE_IDS") || [];
  let maxPos = 0;
  if (member.roles?.cache) {
    member.roles.cache.forEach((role) => {
      if (globalBypass.includes(role.id)) return;
      if (role.position > maxPos) {
        maxPos = role.position;
      }
    });
  }
  return maxPos;
}

function getCommandAccessPosition(member, commandName) {
  if (!member) return -1;
  if (member.id === member.guild?.ownerId) return Infinity;
  if (hasBypass(member)) return getEffectiveHighestPosition(member);

  const normalizedName = String(commandName || '').toLowerCase();
  const cmdConfig = configProvider.get(`CMD_CONFIG_${normalizedName}`) || {};
  const cmdEnabledRoles = Array.isArray(cmdConfig.enabledRoles) ? cmdConfig.enabledRoles : [];

  const allCommandRoles = configProvider.get("COMMAND_ROLE_IDS") || {};
  const legacyRoleIds = allCommandRoles[normalizedName] || allCommandRoles[commandName] || [];

  const roleIds = [...new Set([...cmdEnabledRoles, ...legacyRoleIds])];
  const perms = COMMAND_PERMISSIONS[normalizedName];
  let maxPos = -1;

  const cache = member.roles?.cache;
  if (cache) {
    cache.forEach((role) => {
      const hasRoleAccess = roleIds.includes(role.id);

      let hasPermAccess = false;
      if (perms) {
        if (Array.isArray(perms)) {
          hasPermAccess = perms.some((p) => role.permissions.has(p));
        } else {
          hasPermAccess = role.permissions.has(perms);
        }
      }

      if (hasRoleAccess || hasPermAccess) {
        if (role.position > maxPos) {
          maxPos = role.position;
        }
      }
    });
  }

  return maxPos;
}

module.exports = {
  hasCommandAccess,
  getCommandAccessPosition,
  getEffectiveHighestPosition,
  memberHasAnyRole,
  hasBypass,
};
