const { 
  EmbedBuilder, 
  AuditLogEvent, 
  PermissionFlagsBits, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  ComponentType 
} = require("discord.js");
const ModAction = require("../../models/moderation/ModAction");
const Warn = require("../../models/moderation/Warn");
const Prison = require("../../models/moderation/Prison");
const emojis = require("../../data/emojis");
const configProvider = require("../../systems/core/configProvider");
const { t, getBotLang } = require("../core/i18n");

const ACTION_MAP = {
  ban: 'ban',
  banned: 'ban',
  بان: 'ban',
  باند: 'ban',
  حظر: 'ban',
  تبنيد: 'ban',

  unban: 'unban',
  فك_بان: 'unban',
  فك_حظر: 'unban',

  kick: 'kick',
  طرد: 'kick',

  role: 'role',
  roles: 'role',
  رتب: 'role',
  رتبه: 'role',
  رتبة: 'role',

  timeout: 'timeout',
  time: 'timeout',
  mute: 'timeout',
  ميوت: 'timeout',
  تايم: 'timeout',
  تايماوت: 'timeout',
  اسكات: 'timeout',

  nick: 'nick',
  nickname: 'nick',
  اسم: 'nick',
  نيكنيم: 'nick',

  warn: 'warn',
  warns: 'warn',
  warning: 'warn',
  انذار: 'warn',
  انذارات: 'warn',
  تحذير: 'warn',

  prison: 'prison',
  سجن: 'prison',

  all: 'all',
  كل: 'all',
  الكل: 'all',
  شامل: 'all'
};

async function resolveTargetUser(guild, query) {
  if (!query || typeof query !== 'string') return null;
  const cleanQuery = query.trim();

  const mentionMatch = cleanQuery.match(/^<@!?(\d{17,20})>$/);
  if (mentionMatch) {
    const id = mentionMatch[1];
    const cached = guild.client.users.cache.get(id);
    if (cached) return cached;
    const fetched = await guild.client.users.fetch(id).catch(() => null);
    if (fetched) return fetched;
    return { id, username: id, tag: id, bot: false, isFallback: true };
  }

  if (/^\d{17,20}$/.test(cleanQuery)) {
    const cached = guild.client.users.cache.get(cleanQuery);
    if (cached) return cached;
    const fetched = await guild.client.users.fetch(cleanQuery).catch(() => null);
    if (fetched) return fetched;
    return { id: cleanQuery, username: cleanQuery, tag: cleanQuery, bot: false, isFallback: true };
  }

  const lowerQuery = cleanQuery.toLowerCase();
  const cachedMember = guild.members.cache.find(m => 
    m.user.username.toLowerCase() === lowerQuery ||
    m.displayName.toLowerCase() === lowerQuery ||
    (m.user.globalName && m.user.globalName.toLowerCase() === lowerQuery)
  );
  if (cachedMember) return cachedMember.user;

  try {
    const searched = await guild.members.fetch({ query: cleanQuery, limit: 1 });
    const firstMember = searched.first();
    if (firstMember) return firstMember.user;
  } catch (e) {
  }

  return null;
}

function parseWhoArgs(args) {
  if (!args || args.length === 0) {
    return { action: 'all', userQuery: null };
  }

  let action = null;
  let userQuery = null;

  const firstArgNorm = args[0].toLowerCase();
  if (ACTION_MAP[firstArgNorm]) {
    action = ACTION_MAP[firstArgNorm];
    userQuery = args.slice(1).join(" ").trim();
  } else {
    const lastArgNorm = args[args.length - 1].toLowerCase();
    if (args.length > 1 && ACTION_MAP[lastArgNorm]) {
      action = ACTION_MAP[lastArgNorm];
      userQuery = args.slice(0, args.length - 1).join(" ").trim();
    } else {
      action = 'all';
      userQuery = args.join(" ").trim();
    }
  }

  return { action: action || 'all', userQuery: userQuery || null };
}

async function deepFetchAuditLogs(guild, type, targetId, maxBatches = 5, knownAuditIds = new Set()) {
  const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
  if (!me || !me.permissions.has(PermissionFlagsBits.ViewAuditLog)) return [];

  const matched = [];
  let before = undefined;

  for (let b = 0; b < maxBatches; b++) {
    const logs = await guild.fetchAuditLogs({ type, limit: 100, before }).catch(() => null);
    if (!logs || !logs.entries || logs.entries.size === 0) break;

    let hitKnown = false;
    for (const [, entry] of logs.entries) {
      if (knownAuditIds.has(entry.id)) {
        hitKnown = true;
      }
      if (entry.targetId === targetId || entry.target?.id === targetId) {
        matched.push(entry);
      }
    }

    if (hitKnown) break;

    before = logs.entries.last()?.id;
    if (logs.entries.size < 100) break;
  }

  return matched;
}

function saveEventsToDB(guildId, targetId, targetTag, events) {
  if (!events || events.length === 0) return;
  const operations = [];

  for (const ev of events) {
    if (!ev.id || ev.id.startsWith('db_') || ev.id === 'active_discord_ban') continue;

    operations.push({
      updateOne: {
        filter: { guildId, auditId: ev.id },
        update: {
          $setOnInsert: {
            guildId,
            targetId,
            targetTag: targetTag || null,
            action: ev.type,
            executorId: ev.executorId || null,
            executorTag: ev.executorTag || null,
            reason: ev.reason || null,
            details: ev.details || {},
            auditId: ev.id,
            timestamp: new Date(ev.timestamp)
          }
        },
        upsert: true
      }
    });
  }

  if (operations.length > 0) {
    ModAction.bulkWrite(operations, { ordered: false }).catch(() => {});
  }
}

function formatRoleMentions(rolesList, max = 15) {
  if (!rolesList || rolesList.length === 0) return "";
  const mentions = rolesList.slice(0, max).map(r => {
    if (typeof r === 'string' && r.startsWith('<@&')) return r;
    const id = r.id || r;
    return `<@&${id}>`;
  });
  if (rolesList.length > max) {
    mentions.push(t("moderation.who_more_roles", getBotLang(configProvider), { count: rolesList.length - max }));
  }
  return mentions.join(', ');
}

async function getWhoEvents({ guild, targetUser, action = 'all' }) {
  const targetId = targetUser.id;

  const dbActionFilter = { guildId: guild.id, targetId };
  if (action === 'ban') {
    dbActionFilter.action = { $in: ['ban', 'unban'] };
  } else if (action === 'kick') {
    dbActionFilter.action = 'kick';
  } else if (action === 'role') {
    dbActionFilter.action = { $in: ['role_add', 'role_remove'] };
  } else if (action === 'timeout') {
    dbActionFilter.action = { $in: ['timeout', 'untimeout'] };
  } else if (action === 'nick') {
    dbActionFilter.action = 'nick';
  } else if (action === 'warn') {
    dbActionFilter.action = { $in: ['warn', 'removewarn', 'resetwarns'] };
  } else if (action === 'prison') {
    dbActionFilter.action = { $in: ['prison', 'unprison'] };
  }

  const dbActions = await ModAction.find(dbActionFilter).sort({ timestamp: -1 }).limit(500).lean().catch(() => []);
  const knownAuditIds = new Set(
    dbActions.map(a => a.auditId ? a.auditId.split('_')[0] : null).filter(Boolean)
  );

  const hasCache = knownAuditIds.size > 0;
  const roleBatches = hasCache ? 2 : 8;
  const banBatches = hasCache ? 2 : 5;
  const kickBatches = hasCache ? 2 : 5;
  const memberBatches = hasCache ? 2 : 5;

  const promises = [];

  if (action === 'ban' || action === 'all') {
    promises.push(guild.bans.fetch(targetId).catch(() => null));
  } else {
    promises.push(Promise.resolve(null));
  }

  if (action === 'ban' || action === 'all') {
    promises.push(deepFetchAuditLogs(guild, AuditLogEvent.MemberBanAdd, targetId, banBatches, knownAuditIds));
    promises.push(deepFetchAuditLogs(guild, AuditLogEvent.MemberBanRemove, targetId, banBatches, knownAuditIds));
  } else {
    promises.push(Promise.resolve([]));
    promises.push(Promise.resolve([]));
  }

  if (action === 'kick' || action === 'all') {
    promises.push(deepFetchAuditLogs(guild, AuditLogEvent.MemberKick, targetId, kickBatches, knownAuditIds));
  } else {
    promises.push(Promise.resolve([]));
  }

  if (action === 'role' || action === 'all') {
    promises.push(deepFetchAuditLogs(guild, AuditLogEvent.MemberRoleUpdate, targetId, roleBatches, knownAuditIds));
  } else {
    promises.push(Promise.resolve([]));
  }

  if (action === 'timeout' || action === 'nick' || action === 'all') {
    promises.push(deepFetchAuditLogs(guild, AuditLogEvent.MemberUpdate, targetId, memberBatches, knownAuditIds));
  } else {
    promises.push(Promise.resolve([]));
  }

  if (action === 'warn' || action === 'all') {
    promises.push(Warn.find({ guildId: guild.id, userId: targetId }).sort({ createdAt: -1 }).lean().catch(() => []));
  } else {
    promises.push(Promise.resolve([]));
  }

  if (action === 'prison' || action === 'all') {
    promises.push(Prison.find({ guildId: guild.id, userId: targetId }).sort({ createdAt: -1 }).lean().catch(() => []));
  } else {
    promises.push(Promise.resolve([]));
  }

  const [
    activeDiscordBan,
    auditBanAdds,
    auditBanRemoves,
    auditKicks,
    auditRoleUpdates,
    auditMemberUpdates,
    dbWarns,
    dbPrisons
  ] = await Promise.all(promises);

  const rawEvents = [];
  const seenKeys = new Set();
  const newlyDiscoveredEvents = [];

  function addRawEvent(ev, isNewAudit = false) {
    const timeBucket = Math.floor(new Date(ev.timestamp).getTime() / 10000);
    const key = `${ev.type}_${ev.executorId || 'unknown'}_${timeBucket}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    rawEvents.push(ev);
    if (isNewAudit) {
      newlyDiscoveredEvents.push(ev);
    }
  }

  const lang = getBotLang(configProvider);
  for (const doc of dbActions) {
    let evType = doc.action;
    let label = t('moderation.who_action_default', lang);
    if (doc.action === 'ban') label = '🔨 Ban Member';
    else if (doc.action === 'unban') label = '🔓 Unban Member';
    else if (doc.action === 'kick') label = '👢 Kick Member';
    else if (doc.action === 'role_add') label = 'Role Given';
    else if (doc.action === 'role_remove') label = 'Role Removed (from member)';
    else if (doc.action === 'timeout') label = `${emojis.loading} Timeout Member`;
    else if (doc.action === 'untimeout') label = '⌛ Remove Timeout';
    else if (doc.action === 'nick') label = '🏷️ Nickname Change';
    else if (doc.action === 'warn') label = `${emojis.warning} Warn Member`;
    else if (doc.action === 'prison') label = `${emojis.ticketClose} Prison Member`;

    addRawEvent({
      id: doc.auditId || `db_${doc._id.toString()}`,
      type: evType,
      label,
      executorId: doc.executorId,
      reason: doc.reason,
      details: doc.details || {},
      timestamp: doc.timestamp
    });
  }

  if (action === 'ban' || action === 'all') {
    for (const entry of auditBanAdds) {
      addRawEvent({
        id: entry.id,
        type: 'ban',
        label: '🔨 Ban Member',
        executorId: entry.executorId,
        reason: entry.reason,
        details: {},
        timestamp: entry.createdAt
      }, true);
    }

    for (const entry of auditBanRemoves) {
      addRawEvent({
        id: entry.id,
        type: 'unban',
        label: '🔓 Unban Member',
        executorId: entry.executorId,
        reason: entry.reason || t('moderation.who_unban_default', lang),
        details: {},
        timestamp: entry.createdAt
      }, true);
    }

    if (activeDiscordBan && !rawEvents.some(e => e.type === 'ban')) {
      addRawEvent({
        id: 'active_discord_ban',
        type: 'ban',
        label: '🔨 Ban Member',
        executorId: null,
        reason: activeDiscordBan.reason || t('moderation.who_active_ban', lang),
        details: { isActive: true },
        timestamp: new Date()
      });
    }
  }

  if (action === 'kick' || action === 'all') {
    for (const entry of auditKicks) {
      addRawEvent({
        id: entry.id,
        type: 'kick',
        label: '👢 Kick Member',
        executorId: entry.executorId,
        reason: entry.reason,
        details: {},
        timestamp: entry.createdAt
      }, true);
    }
  }

  if (action === 'role' || action === 'all') {
    for (const entry of auditRoleUpdates) {
      let rolesAdded = [];
      let rolesRemoved = [];
      if (entry.changes) {
        for (const change of entry.changes) {
          if (change.key === '$add' && Array.isArray(change.new)) {
            rolesAdded.push(...change.new);
          } else if (change.key === '$remove' && Array.isArray(change.new)) {
            rolesRemoved.push(...change.new);
          }
        }
      }

      if (rolesAdded.length > 0) {
        addRawEvent({
          id: `${entry.id}_add`,
          type: 'role_add',
          label: 'Role Given',
          executorId: entry.executorId,
          reason: entry.reason,
          details: { rolesAdded },
          timestamp: entry.createdAt
        }, true);
      }

      if (rolesRemoved.length > 0) {
        addRawEvent({
          id: `${entry.id}_remove`,
          type: 'role_remove',
          label: 'Role Removed (from member)',
          executorId: entry.executorId,
          reason: entry.reason,
          details: { rolesRemoved },
          timestamp: entry.createdAt
        }, true);
      }
    }
  }

  if (action === 'timeout' || action === 'nick' || action === 'all') {
    for (const entry of auditMemberUpdates) {
      if (!entry.changes) continue;

      if (action === 'timeout' || action === 'all') {
        const timeoutChange = entry.changes.find(c => c.key === 'communication_disabled_until');
        if (timeoutChange) {
          const isMuted = timeoutChange.new && new Date(timeoutChange.new) > new Date();
          addRawEvent({
            id: entry.id,
            type: isMuted ? 'timeout' : 'untimeout',
            label: isMuted ? `${emojis.loading} Timeout Member` : '⌛ Remove Timeout',
            executorId: entry.executorId,
            reason: entry.reason,
            details: { until: timeoutChange.new },
            timestamp: entry.createdAt
          }, true);
        }
      }

      if (action === 'nick' || action === 'all') {
        const nickChange = entry.changes.find(c => c.key === 'nick');
        if (nickChange) {
          addRawEvent({
            id: entry.id,
            type: 'nick',
            label: '🏷️ Nickname Change',
            executorId: entry.executorId,
            reason: entry.reason,
            details: {
              oldNick: nickChange.old || '',
              newNick: nickChange.new || ''
            },
            timestamp: entry.createdAt
          }, true);
        }
      }
    }
  }

  if (action === 'warn' || action === 'all') {
    for (const w of dbWarns) {
      addRawEvent({
        id: w.warnId || w._id.toString(),
        type: 'warn',
        label: `${emojis.warning} Warn Member`,
        executorId: w.moderatorId,
        reason: w.reason,
        details: { warnId: w.warnId },
        timestamp: w.createdAt
      });
    }
  }

  if (action === 'prison' || action === 'all') {
    for (const p of dbPrisons) {
      addRawEvent({
        id: p._id.toString(),
        type: 'prison',
        label: `${emojis.ticketClose} Prison Member`,
        executorId: p.moderatorId,
        reason: p.reason,
        details: { expiresAt: p.expiresAt },
        timestamp: p.createdAt
      });
    }
  }

  if (newlyDiscoveredEvents.length > 0) {
    saveEventsToDB(guild.id, targetId, targetUser.tag || targetUser.username, newlyDiscoveredEvents);
  }

  let filteredEvents = rawEvents;
  if (action === 'ban') {
    filteredEvents = rawEvents.filter(e => e.type === 'ban' || e.type === 'unban');
  } else if (action === 'role') {
    filteredEvents = rawEvents.filter(e => e.type === 'role_add' || e.type === 'role_remove');
  } else if (action === 'kick') {
    filteredEvents = rawEvents.filter(e => e.type === 'kick');
  } else if (action === 'timeout') {
    filteredEvents = rawEvents.filter(e => e.type === 'timeout' || e.type === 'untimeout');
  } else if (action === 'nick') {
    filteredEvents = rawEvents.filter(e => e.type === 'nick');
  } else if (action === 'warn') {
    filteredEvents = rawEvents.filter(e => e.type === 'warn');
  } else if (action === 'prison') {
    filteredEvents = rawEvents.filter(e => e.type === 'prison');
  }

  filteredEvents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return filteredEvents;
}

function getActionHeader(action, targetUser) {
  const lang = getBotLang(configProvider);
  const mention = `<@${targetUser.id}>`;
  switch (action) {
    case 'ban':
      return t('moderation.who_hdr_ban', lang, { mention });
    case 'kick':
      return t('moderation.who_hdr_kick', lang, { mention });
    case 'role':
      return t('moderation.who_hdr_role', lang, { mention });
    case 'timeout':
      return t('moderation.who_hdr_timeout', lang, { mention });
    case 'nick':
      return t('moderation.who_hdr_nick', lang, { mention });
    case 'warn':
      return t('moderation.who_hdr_warn', lang, { mention });
    case 'prison':
      return t('moderation.who_hdr_prison', lang, { mention });
    case 'all':
    default:
      return t('moderation.who_hdr_all', lang, { mention });
  }
}

function buildWhoPage({ targetUser, action, events, page = 0, totalRecords }) {
  const lang = getBotLang(configProvider);
  const ITEMS_PER_PAGE = 5;
  const totalPages = Math.max(1, Math.ceil(events.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(Math.max(0, page), totalPages - 1);

  const subHeader = getActionHeader(action, targetUser);

  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle(t("moderation.who_title", lang));

  if (events.length === 0) {
    embed.setDescription(
      `**${subHeader}**\n\n` +
      `${emojis.success} ${t("moderation.who_empty", lang)}`
    );
    embed.setFooter({
      text: t("moderation.who_empty_footer", lang)
    });
    embed.setTimestamp();
    return { embed, totalPages: 1, currentPage: 0 };
  }

  const pageEvents = events.slice(currentPage * ITEMS_PER_PAGE, (currentPage + 1) * ITEMS_PER_PAGE);

  let desc = `**${subHeader}**\n\n`;

  pageEvents.forEach((ev, idx) => {
    const globalIndex = (currentPage * ITEMS_PER_PAGE) + idx + 1;
    const timeUnix = Math.floor(new Date(ev.timestamp).getTime() / 1000);
    const modMention = ev.executorId ? `<@${ev.executorId}>` : t('moderation.who_unknown_mod', lang);
    const targetMention = `<@${targetUser.id}>`;

    desc += `**${globalIndex}.** **${ev.label}**\n`;
    desc += `${emojis.user} ${t('moderation.who_by', lang)} ${modMention}\n`;
    desc += `${emojis.user} ${t('moderation.who_target', lang)} ${targetMention}\n`;
    desc += `⏰ <t:${timeUnix}:F> • <t:${timeUnix}:R>\n`;

    if (ev.reason && ev.reason.trim()) {
      desc += `📄 ${t('moderation.who_reason', lang)} ${ev.reason}\n`;
    }

    if (ev.details?.rolesAdded?.length > 0) {
      desc += `${emojis.ticketAdd} ${t('moderation.who_roles_added', lang)} ${formatRoleMentions(ev.details.rolesAdded)}\n`;
    }

    if (ev.details?.rolesRemoved?.length > 0) {
      desc += `➖ ${t('moderation.who_roles_removed', lang)} ${formatRoleMentions(ev.details.rolesRemoved)}\n`;
    }

    if (ev.type === 'nick') {
      const noneTxt = t('moderation.who_none', lang);
      desc += `🏷️ ${t('moderation.who_nick', lang)} \`${ev.details.oldNick || noneTxt}\` ➔ \`${ev.details.newNick || noneTxt}\`\n`;
    }

    if (ev.details?.until) {
      const untilUnix = Math.floor(new Date(ev.details.until).getTime() / 1000);
      desc += `${emojis.loading} ${t('moderation.who_ends', lang)} <t:${untilUnix}:R>\n`;
    }

    desc += `\n`;
  });

  embed.setDescription(desc.trim());
  embed.setFooter({
    text: t('moderation.who_footer', lang, { current: currentPage + 1, total: totalPages, count: totalRecords })
  });
  embed.setTimestamp();

  return { embed, totalPages, currentPage };
}

function buildPaginationButtons(currentPage, totalPages) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("who_first")
      .setEmoji("⏮️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(currentPage === 0),
    new ButtonBuilder()
      .setCustomId("who_prev")
      .setEmoji("◀️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(currentPage === 0),
    new ButtonBuilder()
      .setCustomId("who_indicator")
      .setLabel(`${currentPage + 1}/${totalPages}`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId("who_next")
      .setEmoji("▶️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(currentPage >= totalPages - 1),
    new ButtonBuilder()
      .setCustomId("who_last")
      .setEmoji("⏭️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(currentPage >= totalPages - 1)
  );
}

async function sendWhoResult({ interaction, message, guild, targetUser, action }) {
  const events = await getWhoEvents({ guild, targetUser, action });
  const totalRecords = events.length;

  let currentPage = 0;
  const { embed, totalPages } = buildWhoPage({
    targetUser,
    action,
    events,
    page: currentPage,
    totalRecords
  });

  const components = totalPages > 1 ? [buildPaginationButtons(currentPage, totalPages)] : [];

  let replyMsg = null;
  const authorId = message ? message.author.id : interaction.user.id;

  if (message) {
    replyMsg = await message.reply({ embeds: [embed], components });
  } else if (interaction) {
    replyMsg = await interaction.editReply({ embeds: [embed], components });
  }

  if (totalPages <= 1 || !replyMsg) return;

  const collector = replyMsg.createMessageComponentCollector({
    componentType: ComponentType.Button,
    time: 5 * 60 * 1000
  });

  collector.on("collect", async (i) => {
    if (i.user.id !== authorId) {
      return i.reply({
        content: `${emojis.error} ${t("moderation.who_not_yours", getBotLang(configProvider))}`,
        ephemeral: true
      });
    }

    if (i.customId === "who_first") {
      currentPage = 0;
    } else if (i.customId === "who_prev") {
      currentPage = Math.max(0, currentPage - 1);
    } else if (i.customId === "who_next") {
      currentPage = Math.min(totalPages - 1, currentPage + 1);
    } else if (i.customId === "who_last") {
      currentPage = totalPages - 1;
    }

    const updated = buildWhoPage({
      targetUser,
      action,
      events,
      page: currentPage,
      totalRecords
    });

    await i.update({
      embeds: [updated.embed],
      components: [buildPaginationButtons(currentPage, totalPages)]
    }).catch(() => {});
  });

  collector.on("end", async () => {
    const disabledButtons = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("who_first").setEmoji("⏮️").setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId("who_prev").setEmoji("◀️").setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId("who_indicator").setLabel(`${currentPage + 1}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId("who_next").setEmoji("▶️").setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId("who_last").setEmoji("⏭️").setStyle(ButtonStyle.Secondary).setDisabled(true)
    );

    if (replyMsg.editable) {
      await replyMsg.edit({ components: [disabledButtons] }).catch(() => {});
    }
  });
}

module.exports = {
  ACTION_MAP,
  resolveTargetUser,
  parseWhoArgs,
  deepFetchAuditLogs,
  saveEventsToDB,
  getWhoEvents,
  buildWhoPage,
  buildPaginationButtons,
  sendWhoResult
};
