const crypto = require('crypto');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  MessageFlags,
  StringSelectMenuBuilder,
  TextDisplayBuilder
} = require('discord.js');
const LogsConfig = require('../../../models/guild/LogsConfig');
const { isOwner, deny } = require('../../../utils/core/logCommandAccess');
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

const logChannels = [
  ['log-messages', ['message_deleted', 'message_edited', 'message_pinned', 'message_unpinned', 'messages_bulk_deleted', 'reaction_added', 'reaction_removed']],
  ['log-pic', ['message_deleted']],
  ['log-channels', ['channel_created', 'channel_deleted', 'channel_name_changed', 'channel_topic_changed', 'channel_nsfw_updated', 'slowmode_changed', 'channel_bitrate_updated', 'channel_category_updated', 'channel_type_updated', 'default_archive_duration_updated', 'user_limit_changed', 'voice_region_changed', 'video_quality_updated', 'channel_permissions_changed']],
  ['log-nickname', ['nickname_changed']],
  ['log-join-leave', ['member_joined', 'member_left']],
  ['log-links', ['invite_created', 'invite_deleted']],
  ['log-bots', ['member_joined', 'member_left']],
  ['log-roles', ['role_created', 'role_deleted', 'role_name_changed', 'role_color_changed', 'role_icon_changed', 'role_display_changed', 'role_mentionable_changed', 'role_permissions_changed', 'role_added_to_member', 'role_removed_from_member']],
  ['log-vjoin-vexit', ['voice_channel_joined', 'voice_channel_left']],
  ['log-move', ['voice_channel_drag', 'voice_channel_switched']],
  ['log-ban-unban', ['member_banned', 'member_unbanned']],
  ['log-kick', ['member_kicked']],
  ['log-mute-deafen', ['member_server_muted', 'member_server_unmuted', 'member_server_deafened', 'member_server_undeafened']],
  ['log-time-untime', ['member_timed_out', 'member_timeout_removed']],
  ['log-add-remove-emoji', ['emoji_created', 'emoji_deleted', 'emoji_updated', 'sticker_created', 'sticker_deleted', 'sticker_name_updated', 'sticker_description_updated', 'sticker_tags_updated']],
  ['log-mutevoice', ['member_self_muted', 'member_self_unmuted', 'member_self_deafened', 'member_self_undeafened']],
  ['log-tmute-untmute', ['role_added_to_member', 'role_removed_from_member']]
];

const sessions = new Map();

function sessionKey(guildId, userId, token) {
  return `${guildId}:${userId}:${token}`;
}

function createSession(guildId, userId) {
  const token = crypto.randomBytes(8).toString('hex');
  const session = { guildId, userId, token, logKey: null, channelId: null, expiresAt: Date.now() + 900000 };
  sessions.set(sessionKey(guildId, userId, token), session);
  return session;
}

function getSession(guildId, userId, token) {
  const key = sessionKey(guildId, userId, token);
  const session = sessions.get(key);
  if (!session || session.expiresAt < Date.now()) {
    sessions.delete(key);
    return null;
  }
  session.expiresAt = Date.now() + 900000;
  return session;
}

function getConfiguredChannel(config, group) {
  const eventNames = logChannels.find(([name]) => name === group)?.[1] || [];
  for (const eventName of eventNames) {
    const event = config?.events?.get(eventName);
    if (event?.channelId) return String(event.channelId);
  }
  return null;
}

function buildPanel(session, guild, config) {
  const lang = getBotLang(configProvider);
  const selected = logChannels.find(([name]) => name === session.logKey)?.[0] || t('system.editlog_none_selected', lang);
  const currentChannel = session.channelId ? `<#${session.channelId}>` : t('system.editlog_unset', lang);
  const options = logChannels.map(([label, value]) => ({
    label: getConfiguredChannel(config, label) ? `${emojis.success} ${label}` : label,
    value: label,
    description: getConfiguredChannel(config, label) ? `#${getConfiguredChannel(config, label)}` : t('system.editlog_unset', lang),
    default: value === session.logKey
  }));
  const typeMenu = new StringSelectMenuBuilder()
    .setCustomId(`edit-log:type:${session.guildId}:${session.userId}:${session.token}`)
    .setPlaceholder(t('system.editlog_type_placeholder', lang))
    .addOptions(options);
  const channelMenu = new ChannelSelectMenuBuilder()
    .setCustomId(`edit-log:channel:${session.guildId}:${session.userId}:${session.token}`)
    .setPlaceholder(t('system.editlog_channel_placeholder', lang))
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1);
  if (session.channelId) channelMenu.setDefaultChannels(session.channelId);
  const executeButton = new ButtonBuilder()
    .setCustomId(`edit-log:execute:${session.guildId}:${session.userId}:${session.token}`)
    .setLabel(t('system.editlog_btn', lang))
    .setStyle(ButtonStyle.Success)
    .setDisabled(!session.logKey || !session.channelId);
  const container = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(t('system.editlog_panel', lang, { type: selected, channel: currentChannel })));
  return [container, new ActionRowBuilder().addComponents(typeMenu), new ActionRowBuilder().addComponents(channelMenu), new ActionRowBuilder().addComponents(executeButton)];
}

async function execute(client, message) {
  const lang = getBotLang(configProvider);
  if (!message.guild) return message.reply(`${emojis.error} ${t('system.editlog_guild_only', lang)}`);
  if (!isOwner(message.author.id)) return deny(message);
  const config = await LogsConfig.findOne({ guildId: message.guild.id });
  if (!config) return message.reply(t('system.editlog_create_first', lang));
  const session = createSession(message.guild.id, message.author.id);
  return message.reply({ flags: MessageFlags.IsComponentsV2, components: buildPanel(session, message.guild, config) });
}

async function handleInteraction(interaction) {
  const parts = interaction.customId.split(':');
  if (parts.length !== 5 || parts[0] !== 'edit-log') return false;
  const lang = getBotLang(configProvider);
  const [, type, guildId, userId, token] = parts;
  if (!interaction.guild || interaction.guild.id !== guildId || !isOwner(interaction.user.id) || interaction.user.id !== userId) {
    await interaction.reply({ content: `${emojis.error} ${t('system.editlog_not_yours', lang)}`, flags: MessageFlags.Ephemeral });
    return true;
  }
  const session = getSession(guildId, userId, token);
  if (!session) {
    await interaction.reply({ content: `${emojis.error} ${t('system.editlog_expired', lang)}`, flags: MessageFlags.Ephemeral });
    return true;
  }
  await interaction.deferUpdate().catch(() => null);
  const config = await LogsConfig.findOne({ guildId });
  if (!config) {
    await interaction.editReply({ content: `${emojis.error} ${t('system.editlog_no_config', lang)}`, components: [] }).catch(() => null);
    return true;
  }
  if (type === 'type' && interaction.isStringSelectMenu()) {
    session.logKey = interaction.values[0];
    session.channelId = getConfiguredChannel(config, session.logKey);
    await interaction.editReply({ flags: MessageFlags.IsComponentsV2, components: buildPanel(session, interaction.guild, config) });
    return true;
  }
  if (type === 'channel' && interaction.isChannelSelectMenu()) {
    if (!session.logKey) {
      await interaction.editReply({ content: `${emojis.error} ${t('system.editlog_pick_type', lang)}` }).catch(() => null);
      return true;
    }
    session.channelId = interaction.values[0];
    await interaction.editReply({ flags: MessageFlags.IsComponentsV2, components: buildPanel(session, interaction.guild, config) });
    return true;
  }
  if (type === 'execute' && interaction.isButton()) {
    if (!session.logKey || !session.channelId) {
      await interaction.editReply({ content: `${emojis.error} ${t('system.editlog_pick_both', lang)}` }).catch(() => null);
      return true;
    }
    const eventNames = logChannels.find(([name]) => name === session.logKey)?.[1] || [];
    for (const eventName of eventNames) config.events.set(eventName, { enabled: true, channelId: session.channelId });
    await config.save();
    sessions.delete(sessionKey(guildId, userId, token));
    await interaction.editReply({ flags: MessageFlags.IsComponentsV2, components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.success} ${t('system.editlog_confirmed', lang, { key: session.logKey, channelId: session.channelId })}`))] });
    return true;
  }
  return true;
}

module.exports = {
  name: 'edit-log',
  aliases: ['editlog', 'تعديل-لوق'],
  description: 'تعديل قناة لوق من خلال قائمة الاختيار',
  execute,
  handleInteraction
};
