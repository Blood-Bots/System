const {
  ContainerBuilder,
  MessageFlags,
  StringSelectMenuBuilder,
  PermissionFlagsBits,
} = require('discord.js');
const { PERMISSION_CHOICES, COMMAND_CONFIG } = require('./commandConfig');
const emojis = require('../../../data/emojis');
const configProvider = require('../../core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

const PERMISSION_OPTIONS = PERMISSION_CHOICES.map((choice) => ({
  label: choice.name,
  value: choice.value,
}));

function formatCommandLabels(commands) {
  return commands.map((cmd) => COMMAND_CONFIG[cmd]?.label || cmd).join(', ');
}

function buildPermissionMenu(guildId, userId, action, commands = null) {
  const options = commands
    ? PERMISSION_OPTIONS.filter((opt) => commands.includes(opt.value))
    : PERMISSION_OPTIONS;

  if (!options.length) return null;

  const lang = getBotLang(configProvider);
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`permission-${action}-${userId}`)
    .setPlaceholder(t(action === 'add' ? 'protection.perm_add_placeholder' : 'protection.perm_rem_placeholder', lang))
    .setMinValues(1)
    .setMaxValues(options.length)
    .addOptions(options);

  const titleText = action === 'add'
    ? t('protection.perm_add_title', lang, { userId })
    : t('protection.perm_rem_title', lang, { emoji: emojis.error, userId });

  const container = new ContainerBuilder()
    .addTextDisplayComponents((text) => text.setContent(titleText))
    .addSeparatorComponents((s) => s)
    .addActionRowComponents((row) => row.setComponents(menu));

  return container;
}

function buildPermissionMenuPayload(guildId, userId, action, commands = null, { ephemeral = false } = {}) {
  const container = buildPermissionMenu(guildId, userId, action, commands);
  if (!container) return null;

  let flags = MessageFlags.IsComponentsV2;
  if (ephemeral) flags |= MessageFlags.Ephemeral;

  return { components: [container], flags };
}

function hasAdministrator(member) {
  return member?.permissions?.has(PermissionFlagsBits.Administrator);
}

module.exports = {
  PERMISSION_OPTIONS,
  formatCommandLabels,
  buildPermissionMenu,
  buildPermissionMenuPayload,
  hasAdministrator,
};
