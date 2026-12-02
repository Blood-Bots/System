const { PermissionFlagsBits } = require('discord.js');

const COMMAND_CONFIG = {
  ban: {
    label: 'Ban (حظر)',
    labelEn: 'Ban',
    discordPerm: PermissionFlagsBits.BanMembers,
    discordPermLabel: 'Ban Members',
    protectionType: 'protection-banning',
  },
  softban: {
    label: 'Soft Ban (حظر مؤقت وركل)',
    labelEn: 'Soft Ban',
    discordPerm: PermissionFlagsBits.BanMembers,
    discordPermLabel: 'Ban Members',
    protectionType: 'protection-banning',
  },
  unban: {
    label: 'Unban (إلغاء حظر)',
    labelEn: 'Unban',
    discordPerm: PermissionFlagsBits.BanMembers,
    discordPermLabel: 'Ban Members',
    protectionType: 'protection-banning',
  },
  unbanall: {
    label: 'Unban All (إلغاء حظر الجميع)',
    labelEn: 'Unban All',
    discordPerm: PermissionFlagsBits.BanMembers,
    discordPermLabel: 'Ban Members',
    protectionType: 'protection-banning',
  },
  kick: {
    label: 'Kick (طرد)',
    labelEn: 'Kick',
    discordPerm: PermissionFlagsBits.KickMembers,
    discordPermLabel: 'Kick Members',
    protectionType: 'protection-kicking',
  },
  mute: {
    label: 'Mute (كتم)',
    labelEn: 'Mute',
    discordPerm: PermissionFlagsBits.ModerateMembers,
    discordPermLabel: 'Moderate Members',
    protectionType: 'protection-roles-rename',
  },
  timeout: {
    label: 'Timeout (تايم آوت)',
    labelEn: 'Timeout',
    discordPerm: PermissionFlagsBits.ModerateMembers,
    discordPermLabel: 'Moderate Members',
    protectionType: 'protection-roles-rename',
  },
  untimeout: {
    label: 'Untimeout (إلغاء تايم آوت)',
    labelEn: 'Untimeout',
    discordPerm: PermissionFlagsBits.ModerateMembers,
    discordPermLabel: 'Moderate Members',
    protectionType: 'protection-roles-rename',
  },
  lock: {
    label: 'Lock (قفل قناة)',
    labelEn: 'Lock Channel',
    discordPerm: PermissionFlagsBits.ManageChannels,
    discordPermLabel: 'Manage Channels',
    protectionType: 'protection-channles-rename',
  },
  unlock: {
    label: 'Unlock (فتح قناة)',
    labelEn: 'Unlock Channel',
    discordPerm: PermissionFlagsBits.ManageChannels,
    discordPermLabel: 'Manage Channels',
    protectionType: 'protection-channles-rename',
  },
  lockall: {
    label: 'Lock All (قفل كل القنوات)',
    labelEn: 'Lock All Channels',
    discordPerm: PermissionFlagsBits.ManageChannels,
    discordPermLabel: 'Manage Channels',
    protectionType: 'protection-channles-rename',
  },
  unlockall: {
    label: 'Unlock All (فتح كل القنوات)',
    labelEn: 'Unlock All Channels',
    discordPerm: PermissionFlagsBits.ManageChannels,
    discordPermLabel: 'Manage Channels',
    protectionType: 'protection-channles-rename',
  },
};

const PERMISSION_CHOICES = Object.entries(COMMAND_CONFIG).map(([value, config]) => ({
  name: config.label,
  value,
}));

function getCommandConfig(commandName) {
  return COMMAND_CONFIG[commandName] || null;
}

function getCommandLabel(commandName, lang = 'ar') {
  const cfg = COMMAND_CONFIG[commandName];
  if (!cfg) return commandName;
  return lang === 'en' ? (cfg.labelEn || cfg.label) : cfg.label;
}

function resolveCommandKey(input) {
  if (!input) return null;
  const normalized = input.toLowerCase().replace(/\s+/g, '');
  if (COMMAND_CONFIG[normalized]) return normalized;

  for (const [key, config] of Object.entries(COMMAND_CONFIG)) {
    if (config.label.toLowerCase().replace(/\s+/g, '') === normalized) return key;
  }

  return null;
}

module.exports = {
  COMMAND_CONFIG,
  PERMISSION_CHOICES,
  getCommandConfig,
  getCommandLabel,
  resolveCommandKey,
};
