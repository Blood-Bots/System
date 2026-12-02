const { AuditLogEvent } = require("discord.js");
const InviteStats = require("../models/guild/InviteStats");
const InviteJoin = require("../models/guild/InviteJoin");
const configProvider = require("../systems/core/configProvider");
const emojis = require('../data/emojis');

function isTrackedGuild(guildId) {
  const configured = (configProvider.get("GUILD_ID") || "").trim();
  if (!configured) return true;
  const list = configured.split(",").map((x) => x.trim()).filter(Boolean);
  return list.includes(guildId);
}

function getInviteLogChannelId() {
  return configProvider.get("INVITE_LOG_CHANNEL_ID") || null;
}

function ensureClientStores(client) {
  if (!client.inviteCache) client.inviteCache = new Map();
  if (!client.vanityUsesCache) client.vanityUsesCache = new Map();
  if (!client.joinInviteData) client.joinInviteData = new Map();
  if (!client.leftMarkers) client.leftMarkers = new Map();
}

function leftKey(guildId, userId) {
  return `${guildId}:${userId}`;
}

function markLeft(client, guildId, userId) {
  ensureClientStores(client);
  client.leftMarkers.set(leftKey(guildId, userId), Date.now());
  setTimeout(() => {
    client.leftMarkers.delete(leftKey(guildId, userId));
  }, 10 * 60 * 1000).unref?.();
}

function clearLeftMark(client, guildId, userId) {
  ensureClientStores(client);
  client.leftMarkers.delete(leftKey(guildId, userId));
}

function hasLeftMark(client, guildId, userId) {
  ensureClientStores(client);
  return client.leftMarkers.has(leftKey(guildId, userId));
}

function snapshotInvites(invites) {
  if (!invites) return new Map();
  const snap = new Map();
  for (const inv of invites.values()) {
    snap.set(inv.code, {
      uses: inv.uses ?? 0,
      inviterId: inv.inviter?.id || null,
      inviterTag: inv.inviter?.tag || null,
      maxUses: inv.maxUses ?? 0,
    });
  }
  return snap;
}

async function incInviter(guildId, inviterId, amount) {
  const stats = await InviteStats.findOneAndUpdate(
    { guildId, inviterId },
    { $inc: { invites: amount } },
    { upsert: true, returnDocument: 'after' }
  );
  if (stats.invites < 0) {
    stats.invites = 0;
    await stats.save().catch(() => {});
  }
  return stats.invites;
}

async function getLogChannel(client, guild) {
  if (!isTrackedGuild(guild.id)) return null;
  const channelId = getInviteLogChannelId();
  if (!channelId) return null;
  const cached = guild.channels.cache.get(channelId);
  if (cached) return cached;
  return await client.channels.fetch(channelId).catch(() => null);
}

async function sendLogMessage(guild, client, messageText) {
  if (!messageText) return;
  const logChannel = await getLogChannel(client, guild);
  if (!logChannel) return;
  await logChannel.send({ content: messageText, allowedMentions: { parse: [] } }).catch(() => {});
}

const activeFetchPromises = new Map();

async function fetchGuildInvitesData(client, guild) {
  const guildId = guild.id;
  if (activeFetchPromises.has(guildId)) {
    return activeFetchPromises.get(guildId);
  }

  const promise = (async () => {
    try {
      const timeoutMs = 4000;
      const fetchInvites = guild.invites.fetch({ cache: false }).catch(() => null);
      
      const hasVanity = guild.features?.includes("VANITY_URL") || !!guild.vanityURLCode;
      const fetchVanity = hasVanity ? guild.fetchVanityData().catch(() => null) : Promise.resolve(null);

      const [invites, vanity] = await Promise.all([
        Promise.race([fetchInvites, new Promise((r) => setTimeout(() => r(null), timeoutMs))]),
        Promise.race([fetchVanity, new Promise((r) => setTimeout(() => r(null), 2500))]),
      ]);

      const snap = snapshotInvites(invites);
      const vanityUses = typeof vanity?.uses === "number" ? vanity.uses : null;
      const vanityCode = vanity?.code || guild.vanityURLCode || null;

      if (snap.size > 0) client.inviteCache.set(guildId, snap);
      if (typeof vanityUses === "number") client.vanityUsesCache.set(guildId, vanityUses);

      return { snap, vanityUses, vanityCode };
    } finally {
      setTimeout(() => activeFetchPromises.delete(guildId), 300);
    }
  })();

  activeFetchPromises.set(guildId, promise);
  return promise;
}

async function primeGuildInvites(client, guild) {
  if (!isTrackedGuild(guild.id)) return;
  ensureClientStores(client);
  await fetchGuildInvitesData(client, guild).catch(() => {});
}

async function initInviteTracking(client) {
  ensureClientStores(client);
  for (const guild of client.guilds.cache.values()) {
    if (!isTrackedGuild(guild.id)) continue;
    await primeGuildInvites(client, guild).catch(() => {});
  }
}

function detectUsedInvite(beforeSnap, afterSnap) {
  if (!beforeSnap || !afterSnap || beforeSnap.size === 0) return null;
  
  for (const [code, afterData] of afterSnap.entries()) {
    const beforeData = beforeSnap.get(code);
    const beforeUses = beforeData?.uses ?? 0;
    const afterUses = afterData.uses ?? 0;
    
    if (afterUses > beforeUses) {
      return {
        code,
        inviterId: afterData.inviterId,
        inviterTag: afterData.inviterTag,
      };
    }
  }
  return null;
}

function detectDeletedInvite(beforeSnap, afterSnap) {
  if (!beforeSnap || !afterSnap || beforeSnap.size === 0) return null;
  
  const deleted = [];
  for (const [code, data] of beforeSnap.entries()) {
    if (!afterSnap.has(code)) {
      deleted.push({ code, ...data });
    }
  }
  
  if (deleted.length === 1) {
    return deleted[0];
  }
  return null;
}

async function getBotAdder(guild, botUserId) {
  try {
    const logs = await guild.fetchAuditLogs({
      type: AuditLogEvent.BotAdd,
      limit: 5,
    });
    const entry = logs.entries.find((e) => e.target?.id === botUserId);
    if (!entry) return null;
    const ageMs = Date.now() - entry.createdTimestamp;
    if (ageMs > 60 * 1000) return null;
    return entry.executor ? { id: entry.executor.id, tag: entry.executor.tag } : null;
  } catch {
    return null;
  }
}

async function detectInviteInstant(client, guild, beforeSnap, beforeVanity) {
  try {
    const { snap: afterSnap, vanityUses: afterVanity, vanityCode } = await fetchGuildInvitesData(client, guild);

    const used = detectUsedInvite(beforeSnap, afterSnap);
    if (used) {
      return {
        type: "invite",
        code: used.code,
        inviter: used.inviterId ? { id: used.inviterId, tag: used.inviterTag } : null,
      };
    }

    const deleted = detectDeletedInvite(beforeSnap, afterSnap);
    if (deleted) {
      return {
        type: "invite_deleted",
        code: deleted.code,
        inviter: deleted.inviterId ? { id: deleted.inviterId, tag: deleted.inviterTag } : null,
      };
    }

    if (typeof beforeVanity === "number" && typeof afterVanity === "number") {
      if (afterVanity > beforeVanity) {
        return { type: "vanity", code: vanityCode || "vanity", inviter: null };
      }
    } else if (vanityCode) {
      return { type: "vanity", code: vanityCode, inviter: null };
    }

    if (guild.vanityURLCode) {
      return { type: "vanity", code: guild.vanityURLCode, inviter: null };
    }

    return { type: "unknown", code: null, inviter: null };

  } catch {
    return { type: "unknown", code: null, inviter: null };
  }
}

async function logMemberJoin(member) {
  const guild = member.guild;
  if (!isTrackedGuild(guild.id)) return;
  return processMemberJoin(member).catch((err) => {
    console.error(`[INVITE TRACKER] Error processing join for ${member.id}:`, err);
  });
}

async function processMemberJoin(member) {
  const guild = member.guild;
  const client = member.client;
  
  ensureClientStores(client);

  const channelId = getInviteLogChannelId();
  if (!channelId || !isTrackedGuild(guild.id)) return;

  const isRecentRejoin = hasLeftMark(client, guild.id, member.user.id);

  if (member.user.bot) {
    clearLeftMark(client, guild.id, member.user.id);
    const adder = await getBotAdder(guild, member.user.id);
    const who = adder ? `<@${adder.id}>` : "Unknown";
    sendLogMessage(guild, client, `🤖 **<@${member.user.id}>** has arrived (bot). Added by ${who}.`);
    return;
  }

  try {
    const beforeSnap = client.inviteCache.get(guild.id) || new Map();
    const beforeVanity = client.vanityUsesCache.get(guild.id);

    const joinInfo = await detectInviteInstant(client, guild, beforeSnap, beforeVanity);
    
    client.joinInviteData.set(leftKey(guild.id, member.user.id), joinInfo);

    let messageText = "";
    
    if (joinInfo.type === "invite" || joinInfo.type === "invite_deleted") {
      const inviterText = joinInfo.inviter ? `<@${joinInfo.inviter.id}>` : "Unknown";
      
      let invitesCountText = "";
      if (joinInfo.inviter?.id) {
        const isSelfInvite = joinInfo.inviter.id === member.user.id;
        const existing = await InviteJoin.findOne({
          guildId: guild.id,
          inviteeId: member.user.id,
          active: true,
          inviterId: { $ne: null },
        }).catch(() => null);

        await InviteJoin.findOneAndUpdate(
          { guildId: guild.id, inviteeId: member.user.id },
          {
            $set: {
              inviterId: joinInfo.inviter.id,
              inviteType: joinInfo.type,
              inviteCode: joinInfo.code,
              active: true,
              joinedAt: new Date(),
              leftAt: null,
            },
          },
          { upsert: true, returnDocument: 'after' }
        ).catch(() => null);

        if (!existing && !isRecentRejoin && !isSelfInvite) {
          const newCount = await incInviter(guild.id, joinInfo.inviter.id, 1);
          invitesCountText = `\nwho now has **${newCount}** invites!`;
        } else {
          const stats = await InviteStats.findOne({
            guildId: guild.id,
            inviterId: joinInfo.inviter.id,
          }).catch(() => null);
          invitesCountText = `\nwho now has **${stats?.invites ?? 0}** invites!`;
        }
      }

      const invitedLine =
        joinInfo.inviter?.id === member.user.id
          ? "has invited themself."
          : `They were invited by ${inviterText}.`;

      messageText = `**${member.user.username}** (<@${member.user.id}>) has arrived by using the invite **${joinInfo.code}**.\n${invitedLine}${invitesCountText}`;

    } else if (joinInfo.type === "vanity") {
      await InviteJoin.findOneAndUpdate(
        { guildId: guild.id, inviteeId: member.user.id },
        {
          $set: {
            inviterId: null,
            inviteType: "vanity",
            inviteCode: joinInfo.code,
            active: true,
            joinedAt: new Date(),
            leftAt: null,
          },
        },
        { upsert: true, returnDocument: 'after' }
      ).catch(() => null);

      messageText = `**${member.user.username}** (<@${member.user.id}>) has arrived by using the vanity invite **${joinInfo.code}**.`;

    } else {
      await InviteJoin.findOneAndUpdate(
        { guildId: guild.id, inviteeId: member.user.id },
        {
          $set: {
            inviterId: null,
            inviteType: "unknown",
            inviteCode: null,
            active: true,
            joinedAt: new Date(),
            leftAt: null,
          },
        },
        { upsert: true, returnDocument: 'after' }
      ).catch(() => null);

      messageText = `**${member.user.username}** (<@${member.user.id}>) has arrived. (invite unknown)`;
    }

    sendLogMessage(guild, client, messageText);
    
  } catch {
    sendLogMessage(guild, client, `**${member.user.username}** (<@${member.user.id}>) has arrived.`);
  } finally {
    clearLeftMark(client, guild.id, member.user.id);
  }
}

async function logMemberLeave(member) {
  const guild = member.guild;
  const client = member.client;
  if (!isTrackedGuild(guild.id)) return;
  ensureClientStores(client);

  const channelId = getInviteLogChannelId();
  if (!channelId) return;

  const userId = member.user?.id || member.id;
  const username = member.user?.username || "Unknown";

  markLeft(client, guild.id, userId);

  const activeDoc = await InviteJoin.findOne({
    guildId: guild.id,
    inviteeId: userId,
    active: true,
  }).catch(() => null);

  let messageText = "";

  if (activeDoc?.inviteType === "vanity") {
    await InviteJoin.findOneAndUpdate(
      { guildId: guild.id, inviteeId: userId },
      { $set: { active: false, leftAt: new Date() } }
    ).catch(() => null);

    messageText = `**${username}** (<@${userId}>) has left. They were invited using the vanity invite **${activeDoc.inviteCode || "vanity"}**.`;

  } else if (activeDoc?.inviterId) {
    await InviteJoin.findOneAndUpdate(
      { guildId: guild.id, inviteeId: userId },
      { $set: { active: false, leftAt: new Date() } }
    ).catch(() => null);
    
    await incInviter(guild.id, activeDoc.inviterId, -1).catch(() => null);

    const invitedLine =
      activeDoc.inviterId === userId
        ? "has invited themself."
        : `They were invited by <@${activeDoc.inviterId}>.`;

    messageText = `**${username}** (<@${userId}>) has left. ${invitedLine}`;

  } else {
    if (activeDoc) {
      await InviteJoin.findOneAndUpdate(
        { guildId: guild.id, inviteeId: userId },
        { $set: { active: false, leftAt: new Date() } }
      ).catch(() => null);
    }

    const joinInfo = client.joinInviteData.get(leftKey(guild.id, userId));

    if (joinInfo?.type === "invite" || joinInfo?.type === "invite_deleted") {
      const inviterText = joinInfo.inviter ? `<@${joinInfo.inviter.id}>` : "Unknown";
      const invitedLine =
        joinInfo.inviter?.id === userId
          ? "has invited themself."
          : `They were invited by ${inviterText}.`;
      messageText = `**${username}** (<@${userId}>) has left. ${invitedLine}`;

    } else if (joinInfo?.type === "vanity") {
      messageText = `**${username}** (<@${userId}>) has left. They were invited using the vanity invite **${joinInfo.code}**.`;

    } else {
      messageText = `**${username}** (<@${userId}>) has left.`;
    }
  }

  sendLogMessage(guild, client, messageText);
}

async function logInviteCreate(invite) {
  const guild = invite.guild;
  const client = guild.client;
  if (!isTrackedGuild(guild.id)) return;

  await primeGuildInvites(client, guild).catch(() => {});

  const inviter = invite.inviter ? `<@${invite.inviter.id}>` : "Unknown";
  const channel = invite.channel ? `<#${invite.channel.id}>` : "Unknown";
  const maxUses = typeof invite.maxUses === "number" ? invite.maxUses : "∞";
  const expires = invite.expiresTimestamp
    ? `<t:${Math.floor(invite.expiresTimestamp / 1000)}:R>`
    : "Never";

  const text =
    `${emojis.link} Invite created: **${invite.code}**\n` +
    `By: ${inviter} | Channel: ${channel}\n` +
    `MaxUses: **${maxUses}** | Expires: **${expires}**`;

  sendLogMessage(guild, client, text);
}

async function logInviteDelete(invite) {
  const guild = invite.guild;
  const client = guild.client;
  if (!isTrackedGuild(guild.id)) return;

  await primeGuildInvites(client, guild).catch(() => {});

  const inviter = invite.inviter ? `<@${invite.inviter.id}>` : "Unknown";
  const channel = invite.channel ? `<#${invite.channel.id}>` : "Unknown";

  const text =
    `${emojis.ticketDelete} Invite deleted: **${invite.code}**\n` +
    `By: ${inviter} | Channel: ${channel}`;

  sendLogMessage(guild, client, text);
}

module.exports = {
  initInviteTracking,
  primeGuildInvites,
  logMemberJoin,
  logMemberLeave,
  logInviteCreate,
  logInviteDelete,
};
