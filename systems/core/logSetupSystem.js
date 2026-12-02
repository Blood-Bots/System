const { ChannelType, PermissionFlagsBits } = require('discord.js');
const LogsConfig = require('../../models/guild/LogsConfig');

const LOG_CHANNELS = [
  ['log-server', [
    'afk_channel_updated', 'boost_level_decreased', 'boost_level_increased', 'content_filter_updated',
    'default_notifications_updated', 'mfa_level_updated', 'nsfw_level_updated', 'ownership_transferred',
    'preferred_locale_updated', 'server_banner_updated', 'server_features_updated', 'server_icon_updated',
    'server_name_updated', 'splash_updated', 'system_channel_updated', 'vanity_url_updated',
    'verification_level_updated', 'member_boosted_server', 'member_stopped_boosting'
  ]],
  ['log-messages', [
    'message_deleted', 'message_edited', 'message_pinned', 'message_unpinned',
    'messages_bulk_deleted', 'poll_vote_added', 'poll_vote_removed',
    'reaction_added', 'reaction_removed'
  ]],
  ['log-channels', [
    'channel_created', 'channel_deleted', 'channel_name_changed', 'channel_topic_changed',
    'channel_nsfw_updated', 'slowmode_changed', 'channel_bitrate_updated', 'channel_category_updated',
    'channel_type_updated', 'default_archive_duration_updated', 'user_limit_changed',
    'voice_region_changed', 'video_quality_updated', 'channel_permissions_changed'
  ]],
  ['log-nickname', ['nickname_changed']],
  ['log-join-leave', ['member_joined', 'member_left']],
  ['log-links', ['invite_created', 'invite_deleted']],
  ['log-bots', ['bot_joined', 'bot_left']],
  ['log-roles', [
    'role_created', 'role_deleted', 'role_name_changed', 'role_color_changed',
    'role_icon_changed', 'role_display_changed', 'role_mentionable_changed',
    'role_permissions_changed', 'role_added_to_member', 'role_removed_from_member'
  ]],
  ['log-vjoin-vexit', [
    'voice_channel_joined', 'voice_channel_left', 'voice_channel_disconnect',
    'voice_channel_status_updated', 'stream_started', 'stream_stopped',
    'camera_started', 'camera_stopped'
  ]],
  ['log-move', ['voice_channel_drag', 'voice_channel_switched']],
  ['log-ban-unban', ['member_banned', 'member_unbanned']],
  ['log-kick', ['member_kicked', 'members_pruned']],
  ['log-mute-deafen', [
    'member_server_muted', 'member_server_unmuted',
    'member_server_deafened', 'member_server_undeafened'
  ]],
  ['log-time-untime', ['member_timed_out', 'member_timeout_removed']],
  ['log-add-remove-emoji', [
    'emoji_created', 'emoji_deleted', 'emoji_updated',
    'sticker_created', 'sticker_deleted', 'sticker_name_updated',
    'sticker_description_updated', 'sticker_tags_updated'
  ]],
  ['log-soundboard', [
    'soundboard_sound_created', 'soundboard_sound_updated', 'soundboard_sound_deleted'
  ]],
  ['log-mutevoice', [
    'member_self_muted', 'member_self_unmuted',
    'member_self_deafened', 'member_self_undeafened'
  ]],
  ['log-threads', [
    'thread_archive_duration_updated', 'thread_archived', 'thread_created', 'thread_deleted',
    'thread_invitable_updated', 'thread_locked', 'thread_member_added', 'thread_member_removed',
    'thread_name_updated', 'thread_slowmode_updated', 'thread_unarchived', 'thread_unlocked'
  ]],
  ['log-events', [
    'event_cover_image_updated', 'event_created', 'event_deleted', 'event_description_updated',
    'event_ended', 'event_location_updated', 'event_name_updated', 'event_rsvp_added',
    'event_rsvp_removed', 'event_started', 'event_time_updated', 'event_type_updated'
  ]],
  ['log-automod', [
    'automod_action_triggered', 'automod_rule_created', 'automod_rule_deleted',
    'automod_rule_enabled_updated', 'automod_rule_name_updated'
  ]],
  ['log-stage', [
    'stage_discoverable_updated', 'stage_ended', 'stage_started', 'stage_topic_updated',
    'request_to_speak', 'speaker_added_to_stage', 'speaker_removed_from_stage'
  ]],
  ['log-webhooks', [
    'webhook_avatar_updated', 'webhook_channel_updated', 'webhook_created',
    'webhook_deleted', 'webhook_name_updated'
  ]],
  ['log-integrations', [
    'integration_added', 'integration_emoticons_updated', 'integration_expire_behavior_updated',
    'integration_grace_period_updated', 'integration_name_updated', 'integration_removed'
  ]]
];

async function setupServerLogs(guild, viewerRole = null) {
  const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
  if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error('MISSING_MANAGE_CHANNELS');
  }

  const permissions = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks] }
  ];

  if (viewerRole) {
    permissions.push({ id: viewerRole.id, allow: [PermissionFlagsBits.ViewChannel] });
  }

  let category = guild.channels.cache.find(
    c => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === 'server logs'
  );

  if (!category) {
    category = await guild.channels.create({
      name: 'Server Logs',
      type: ChannelType.GuildCategory,
      permissionOverwrites: permissions
    });
  } else if (viewerRole) {
    await category.permissionOverwrites.edit(viewerRole.id, { ViewChannel: true }).catch(() => {});
  }

  let logsConfig = await LogsConfig.findOne({ guildId: guild.id });
  if (!logsConfig) {
    logsConfig = new LogsConfig({ guildId: guild.id, events: new Map() });
  }
  if (!logsConfig.events) {
    logsConfig.events = new Map();
  }

  let createdCount = 0;
  let linkedEventsCount = 0;

  for (const [name, eventNames] of LOG_CHANNELS) {
    let channel = guild.channels.cache.find(
      c => c.type === ChannelType.GuildText && c.parentId === category.id && c.name === name
    );

    if (!channel) {
      channel = await guild.channels.create({
        name,
        type: ChannelType.GuildText,
        parent: category.id,
        permissionOverwrites: permissions
      });
      createdCount++;
    } else if (viewerRole) {
      await channel.permissionOverwrites.edit(viewerRole.id, { ViewChannel: true }).catch(() => {});
    }

    for (const eventName of eventNames) {
      logsConfig.events.set(eventName, { enabled: true, channelId: channel.id });
      linkedEventsCount++;
    }
  }

  await logsConfig.save();

  return {
    categoryName: category.name,
    totalChannels: LOG_CHANNELS.length,
    createdCount,
    linkedEventsCount
  };
}

async function deleteServerLogs(guild) {
  const config = await LogsConfig.findOne({ guildId: guild.id }).catch(() => null);
  const channelIds = new Set();

  if (config?.events) {
    for (const value of config.events.values()) {
      if (value?.channelId) channelIds.add(String(value.channelId));
    }
  }

  const category = guild.channels.cache.find(
    c => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === 'server logs'
  );

  if (category) {
    for (const ch of guild.channels.cache.values()) {
      if (ch.parentId === category.id) {
        channelIds.add(ch.id);
      }
    }
  }

  let deletedCount = 0;
  for (const channelId of channelIds) {
    const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
    if (channel) {
      await channel.delete().catch(() => null);
      deletedCount++;
    }
  }

  if (category) {
    await category.delete().catch(() => null);
  }

  await LogsConfig.findOneAndUpdate(
    { guildId: guild.id },
    { $set: { events: new Map(), updatedAt: new Date() } },
    { upsert: true }
  ).catch(() => null);

  return { deletedCount, hadCategory: Boolean(category) };
}

async function cleanupDeletedLogChannel(guildId, channelId) {
  if (!guildId || !channelId) return 0;
  const config = await LogsConfig.findOne({ guildId }).catch(() => null);
  if (!config?.events) return 0;

  let updatedCount = 0;
  for (const [eventKey, value] of config.events.entries()) {
    if (value?.channelId && String(value.channelId) === String(channelId)) {
      config.events.set(eventKey, { enabled: false, channelId: null });
      updatedCount++;
    }
  }

  if (updatedCount > 0) {
    await config.save().catch(() => null);
  }
  return updatedCount;
}

module.exports = {
  LOG_CHANNELS,
  setupServerLogs,
  deleteServerLogs,
  cleanupDeletedLogChannel
};

