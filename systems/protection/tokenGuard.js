const {
  Events,
  Routes,
  AuditLogEvent,
  EmbedBuilder,
} = require("discord.js");
const axios = require("axios");
const logger = require("../../utils/core/logger");

const GATEWAY_POLL_INTERVAL_MS = 20_000;
const LOCAL_ACTION_TTL_MS = 15_000;
const INTERACTION_CHANNEL_TTL_MS = 30_000;
const LOCAL_IDENTIFY_GRACE_MS = 30_000;

/**
 * Token Breach & Self-Protection System
 * Detects unauthorized use of the bot token (Discord Bot Client, nukers, external scripts),
 * reverts unauthorized role grants & bans the recipient, leaves all guilds, and alerts the owner.
 */
module.exports = function initTokenGuard(client) {
  if (!client || client.__tokenGuardInitialized) return;
  client.__tokenGuardInitialized = true;

  let isBreachTriggered = false;
  let lastRemainingSessions = null;
  let lastExpectedIdentifyAt = Date.now();
  let pollTimer = null;
  let cachedOwnerIds = new Set();

  // Track legitimate local REST actions so our own bot never triggers false alarms
  const localMessageChannels = new Map(); // channelId -> expiresAt
  const localGuildActions = new Map(); // guildId -> expiresAt
  const localChannelActions = new Map(); // channelId -> expiresAt
  let lastLocalUserPatchAt = 0;

  function pruneMap(map) {
    const now = Date.now();
    for (const [key, expiresAt] of map.entries()) {
      if (expiresAt <= now) map.delete(key);
    }
  }

  function mark(map, key, ttlMs) {
    if (!key) return;
    if (map.size > 500) pruneMap(map);
    map.set(key, Date.now() + ttlMs);
  }

  function isMarked(map, key) {
    if (!key) return false;
    const expiresAt = map.get(key);
    if (!expiresAt) return false;
    if (expiresAt <= Date.now()) {
      map.delete(key);
      return false;
    }
    return true;
  }

  // Wrap client.rest.request once to record every legitimate mutation initiated by this process
  const originalRestRequest = client.rest.request.bind(client.rest);
  client.rest.request = async function wrappedRestRequest(options) {
    if (!isBreachTriggered && options && options.method && options.method !== "GET") {
      const route = String(options.fullRoute || "");
      const channelMatch = route.match(/^\/channels\/(\d+)/);
      const guildMatch = route.match(/^\/guilds\/(\d+)/);

      if (channelMatch) {
        const channelId = channelMatch[1];
        if (route.endsWith("/messages")) {
          mark(localMessageChannels, channelId, LOCAL_ACTION_TTL_MS);
        } else {
          mark(localChannelActions, channelId, LOCAL_ACTION_TTL_MS);
        }
        const cachedChannel = client.channels.cache.get(channelId);
        if (cachedChannel && cachedChannel.guildId) {
          mark(localGuildActions, cachedChannel.guildId, LOCAL_ACTION_TTL_MS);
        }
      }

      if (guildMatch) {
        mark(localGuildActions, guildMatch[1], LOCAL_ACTION_TTL_MS);
      }

      if (route === "/users/@me") {
        lastLocalUserPatchAt = Date.now();
      }
    }
    return originalRestRequest(options);
  };

  // Whitelist channels where an interaction occurred (covers deferred/followup replies)
  client.on(Events.InteractionCreate, (interaction) => {
    if (interaction && interaction.channelId) {
      mark(localMessageChannels, interaction.channelId, INTERACTION_CHANNEL_TTL_MS);
    }
  });

  // Track our own shard reconnects so local IDENTIFY calls don't trigger session_start_limit alert
  client.on(Events.ShardDisconnect, () => {
    lastExpectedIdentifyAt = Date.now();
  });
  client.on(Events.ShardReconnecting, () => {
    lastExpectedIdentifyAt = Date.now();
  });
  client.on(Events.ShardReady, () => {
    lastExpectedIdentifyAt = Date.now();
  });

  async function resolveOwnerIds() {
    const ids = new Set();
    if (process.env.OWNER_ID) {
      for (const id of process.env.OWNER_ID.split(",")) {
        const trimmed = id.trim();
        if (/^\d{17,20}$/.test(trimmed)) ids.add(trimmed);
      }
    }

    try {
      if (!client.application?.owner) {
        await client.application?.fetch();
      }
      const owner = client.application?.owner;
      if (owner) {
        if ("members" in owner && owner.members) {
          for (const member of owner.members.values()) {
            ids.add(member.id);
          }
        } else if (owner.id) {
          ids.add(owner.id);
        }
      }
    } catch {
      // Ignore application fetch errors
    }

    cachedOwnerIds = ids;
    return ids;
  }

  async function sendEmergencyAlerts(reason, details) {
    const ownerIds = cachedOwnerIds.size > 0 ? cachedOwnerIds : await resolveOwnerIds();

    const embed = new EmbedBuilder()
      .setColor(0xff0000)
      .setTitle("🚨 تحذير أمني خطير: اختراق توكن البوت!")
      .setDescription(
        `تم اكتشاف استخدام غير مصرح به لتوكن البوت (**${client.user?.tag || "Bot"}**).\n` +
        `تم تفعيل الحماية القصوى: الخروج من جميع السيرفرات وإيقاف البوت فوراً.`
      )
      .addFields(
        { name: "سبب الاكتشاف", value: reason, inline: false },
        { name: "التفاصيل", value: details || "لا توجد تفاصيل إضافية", inline: false },
        {
          name: "الإجراء المطلوب فوراً",
          value: "ادخل على **Discord Developer Portal** واعمل **Reset Token** فوراً!",
          inline: false,
        }
      )
      .setTimestamp();

    const dmTasks = Array.from(ownerIds).map(async (ownerId) => {
      try {
        const user = await client.users.fetch(ownerId);
        await user.send({ embeds: [embed] });
      } catch (err) {
        logger.warn("TOKEN_GUARD", `Failed to DM owner ${ownerId}: ${err.message}`);
      }
    });

    const webhookUrl = process.env.TOKEN_GUARD_WEBHOOK_URL;
    const webhookTask = webhookUrl
      ? axios
          .post(webhookUrl, {
            content: "@everyone 🚨 **TOKEN BREACH DETECTED!**",
            embeds: [embed.toJSON()],
          })
          .catch((err) => {
            logger.warn("TOKEN_GUARD", `Webhook alert failed: ${err.message}`);
          })
      : Promise.resolve();

    await Promise.allSettled([...dmTasks, webhookTask]);
  }

  async function remediateUnauthorizedRoleGrant(guild, auditEntry) {
    const targetUserId = auditEntry.targetId;
    if (!guild || !targetUserId) return "";

    const addedRoleIds = [];
    for (const change of auditEntry.changes || []) {
      if (change.key === "$add" && Array.isArray(change.new)) {
        for (const roleObj of change.new) {
          if (roleObj && roleObj.id) addedRoleIds.push(roleObj.id);
        }
      }
    }

    const actions = [];
    try {
      const member = await guild.members.fetch(targetUserId).catch(() => null);
      if (member) {
        if (addedRoleIds.length > 0) {
          await member.roles
            .remove(addedRoleIds, "[TokenGuard] Unauthorized role grant via compromised token")
            .then(() => actions.push(`تم سحب الرتب (${addedRoleIds.length})`))
            .catch((e) => actions.push(`فشل سحب الرتب: ${e.message}`));
        }

        await member
          .ban({ reason: "[TokenGuard] Received unauthorized role from compromised bot token" })
          .then(() => actions.push(`تم حظر العضو (<@${targetUserId}>)`))
          .catch((e) => actions.push(`فشل حظر العضو: ${e.message}`));
      } else {
        await guild.members
          .ban(targetUserId, { reason: "[TokenGuard] Received unauthorized role from compromised bot token" })
          .then(() => actions.push(`تم حظر العضو (<@${targetUserId}>)`))
          .catch((e) => actions.push(`فشل حظر العضو: ${e.message}`));
      }
    } catch (err) {
      actions.push(`خطأ أثناء المعالجة: ${err.message}`);
    }

    return actions.join(" | ");
  }

  async function remediateUnauthorizedRoleCreate(guild, auditEntry) {
    if (!guild || !auditEntry.targetId) return "";
    try {
      await guild.roles.delete(
        auditEntry.targetId,
        "[TokenGuard] Unauthorized role creation via compromised token"
      );
      return `تم حذف الرتبة المنشأة (${auditEntry.targetId})`;
    } catch (err) {
      return `فشل حذف الرتبة: ${err.message}`;
    }
  }

  async function triggerBreachLockdown({ reason, details, compromisedGuild = null, preLeaveTask = null }) {
    if (isBreachTriggered) return;
    isBreachTriggered = true;

    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    logger.error("TOKEN_GUARD", `BREACH DETECTED: ${reason} — ${details}`);

    let extraReport = "";
    if (typeof preLeaveTask === "function") {
      try {
        extraReport = await preLeaveTask();
      } catch (err) {
        extraReport = `Pre-leave error: ${err.message}`;
      }
    }

    const fullDetails = extraReport ? `${details}\n**إجراء الحماية:** ${extraReport}` : details;

    // Alert owners & leave all other guilds in parallel for maximum speed
    const otherGuilds = Array.from(client.guilds.cache.values()).filter(
      (g) => !compromisedGuild || g.id !== compromisedGuild.id
    );

    await Promise.allSettled([
      sendEmergencyAlerts(reason, fullDetails),
      ...otherGuilds.map((g) => g.leave().catch(() => null)),
    ]);

    if (compromisedGuild) {
      await compromisedGuild.leave().catch(() => null);
    }

    logger.error("TOKEN_GUARD", "All guilds left and owner alerted. Shutting down process.");
    try {
      client.destroy();
    } catch {
      // Ignore destroy errors
    }
    process.exit(1);
  }

  async function checkGatewaySessionLimit(source = "poll") {
    if (isBreachTriggered || !client.isReady()) return;
    try {
      const data = await client.rest.get(Routes.gatewayBot());
      const remaining = data?.session_start_limit?.remaining;
      if (typeof remaining !== "number") return;

      if (lastRemainingSessions === null) {
        lastRemainingSessions = remaining;
        return;
      }

      if (remaining < lastRemainingSessions) {
        const withinLocalGrace = Date.now() - lastExpectedIdentifyAt < LOCAL_IDENTIFY_GRACE_MS;
        const diff = lastRemainingSessions - remaining;
        lastRemainingSessions = remaining;

        if (!withinLocalGrace) {
          if (diff >= 2) {
            await triggerBreachLockdown({
              reason: "تسجيل دخول خارجي متكرر بالتوكن (Gateway Session Start)",
              details: `انخفض رصيد الجلسات المتبقية بمقدار **${diff}** دفعة واحدة (المتبقي الآن: ${remaining}) عبر فحص (${source}).`,
            });
          } else {
            logger.warn(
              "TOKEN_GUARD",
              `Gateway session_start_limit.remaining dropped by 1 (remaining: ${remaining}, source: ${source}). Sending soft warning without lockdown.`
            );
          }
        }
      } else {
        // Update if window reset (remaining increased)
        lastRemainingSessions = remaining;
      }
    } catch (err) {
      logger.warn("TOKEN_GUARD", `Gateway limit check failed: ${err.message}`);
    }
  }

  // Layer 1: Poll gateway/bot after a short settle delay so our own IDENTIFY is already counted
  client.once(Events.ClientReady, async () => {
    await resolveOwnerIds();
    setTimeout(async () => {
      await checkGatewaySessionLimit("startup");
      pollTimer = setInterval(() => checkGatewaySessionLimit("interval"), GATEWAY_POLL_INTERVAL_MS);
      if (typeof pollTimer.unref === "function") pollTimer.unref();
    }, 10_000);
    logger.success("TOKEN_GUARD", "Token Breach & Anti-Hijack Protection active");
  });

  // Layer 1b: Instant gateway check if bot's own presence changes unexpectedly
  client.on(Events.PresenceUpdate, (_oldPresence, newPresence) => {
    if (isBreachTriggered || !client.user) return;
    if (newPresence && newPresence.userId === client.user.id) {
      checkGatewaySessionLimit("presence_change");
    }
  });

  // Layer 2: Catch unauthorized dangerous/spam messages sent using the bot's token
  const unmarkedMessageTimestamps = [];
  client.on(Events.MessageCreate, async (message) => {
    if (isBreachTriggered || !client.user) return;
    if (message.author?.id !== client.user.id) return;

    if (!isMarked(localMessageChannels, message.channelId)) {
      const content = message.content || "";
      const isDangerousContent =
        /@everyone|@here/i.test(content) ||
        /(?:discord\.gg\/|discord\.com\/invite\/|discordapp\.com\/invite\/)/i.test(content);

      const now = Date.now();
      unmarkedMessageTimestamps.push(now);
      while (unmarkedMessageTimestamps.length > 0 && now - unmarkedMessageTimestamps[0] > 5000) {
        unmarkedMessageTimestamps.shift();
      }

      if (isDangerousContent || unmarkedMessageTimestamps.length >= 3) {
        await triggerBreachLockdown({
          reason: "إرسال رسالة غير مصرح بها بحساب البوت",
          details: `تم إرسال رسالة مشبوهة من خارج كود البوت في روم <#${message.channelId}> (${message.guild ? `سيرفر: ${message.guild.name}` : "DM"}).`,
          compromisedGuild: message.guild || null,
        });
      } else {
        logger.warn("TOKEN_GUARD", `Unmarked bot message in channel ${message.channelId} (ignored single non-dangerous message).`);
      }
    }
  });

  const DANGEROUS_AUDIT_ACTIONS = new Set([
    AuditLogEvent.MemberRoleUpdate,
    AuditLogEvent.RoleCreate,
    AuditLogEvent.RoleDelete,
    AuditLogEvent.RoleUpdate,
    AuditLogEvent.ChannelDelete,
    AuditLogEvent.ChannelCreate,
    AuditLogEvent.MemberBanAdd,
    AuditLogEvent.MemberKick,
    AuditLogEvent.WebhookCreate,
    AuditLogEvent.GuildUpdate,
    AuditLogEvent.BotAdd,
  ]);

  // Layer 3: Catch unauthorized dangerous Audit Log actions (role grants, bans, channel/role deletions, etc.)
  client.on(Events.GuildAuditLogEntryCreate, async (auditEntry, guild) => {
    if (isBreachTriggered || !client.user) return;
    if (!auditEntry || auditEntry.executorId !== client.user.id) return;
    if (!DANGEROUS_AUDIT_ACTIONS.has(auditEntry.action)) return;

    const authorizedInGuild =
      isMarked(localGuildActions, guild.id) ||
      isMarked(localChannelActions, auditEntry.targetId) ||
      isMarked(localChannelActions, auditEntry.extra?.channel?.id);

    if (authorizedInGuild) return;

    // Unauthorized MemberRoleUpdate (e.g., granting admin/straight role)
    if (auditEntry.action === AuditLogEvent.MemberRoleUpdate) {
      const hasRoleAdd = (auditEntry.changes || []).some((c) => c.key === "$add");
      if (hasRoleAdd) {
        await triggerBreachLockdown({
          reason: "منح رتبة غير مصرح بها عبر توكن البوت",
          details: `تم إعطاء رتبة للعضو <@${auditEntry.targetId}> في سيرفر **${guild.name}** (${guild.id}) من خارج كود البوت.`,
          compromisedGuild: guild,
          preLeaveTask: () => remediateUnauthorizedRoleGrant(guild, auditEntry),
        });
        return;
      }
    }

    // Unauthorized RoleCreate
    if (auditEntry.action === AuditLogEvent.RoleCreate) {
      await triggerBreachLockdown({
        reason: "إنشاء رتبة غير مصرح بها عبر توكن البوت",
        details: `تم إنشاء رتبة جديدة (${auditEntry.targetId}) في سيرفر **${guild.name}** (${guild.id}) من خارج كود البوت.`,
        compromisedGuild: guild,
        preLeaveTask: () => remediateUnauthorizedRoleCreate(guild, auditEntry),
      });
      return;
    }

    // Any other unauthorized audit log action executed by the bot's token
    await triggerBreachLockdown({
      reason: `تنفيذ إجراء إداري غير مصرح به (Audit Action: ${auditEntry.action})`,
      details: `تم تنفيذ إجراء إداري بحساب البوت في سيرفر **${guild.name}** (${guild.id}) على الهدف \`${auditEntry.targetId || "N/A"}\` من خارج كود البوت.`,
      compromisedGuild: guild,
    });
  });

  // Layer 4: Catch unauthorized bot profile changes (username/avatar)
  client.on(Events.UserUpdate, async (_oldUser, newUser) => {
    if (isBreachTriggered || !client.user) return;
    if (newUser.id !== client.user.id) return;
    if (Date.now() - lastLocalUserPatchAt < LOCAL_ACTION_TTL_MS) return;

    await triggerBreachLockdown({
      reason: "تعديل بيانات البوت (الاسم أو الصورة) من خارج الكود",
      details: `تم تعديل حساب البوت (**${newUser.tag}**) من جهة خارجية.`,
    });
  });
};

