const path = require("path");
const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const Automation = require("../../models/automation/Automation");
const { findCommandFile, checkCommandPermissions } = require("../../handlers/commandHandler");
const logger = require("../../utils/core/logger");

// In-memory cache: guildId -> Array<AutomationLeanDoc>
const automationCache = new Map();
// Cooldown map: `${ruleId}:${userId}` -> expiresAt (ms)
const cooldownMap = new Map();

const cooldownSweep = setInterval(() => {
  const now = Date.now();
  for (const [key, expiresAt] of cooldownMap.entries()) {
    if (now >= expiresAt) cooldownMap.delete(key);
  }
}, 60 * 1000);
if (cooldownSweep.unref) cooldownSweep.unref();

/**
 * Refresh the in-memory automation cache for a specific guild.
 * Called immediately by the Dashboard/API whenever a rule is created, updated, toggled, or deleted.
 */
async function refreshCache(guildId) {
  if (!guildId) return [];
  try {
    const rules = await Automation.find({ guildId: String(guildId), enabled: true })
      .sort({ createdAt: 1 })
      .lean();
    automationCache.set(String(guildId), rules);
    return rules;
  } catch (err) {
    logger.error("AUTOMATION_ENGINE", `Failed to refresh cache for guild ${guildId}`, err);
    return [];
  }
}

function invalidateCache(guildId) {
  if (guildId) automationCache.delete(String(guildId));
}

async function getGuildRules(guildId) {
  const key = String(guildId);
  if (!automationCache.has(key)) {
    return refreshCache(key);
  }
  return automationCache.get(key) || [];
}

/**
 * Check if message content matches trigger configuration.
 */
function matchesTrigger(content, trigger) {
  if (!trigger || typeof trigger.keyword !== "string" || !trigger.keyword.trim()) {
    return false;
  }

  const rawContent = String(content || "").trim();
  const rawKeyword = trigger.keyword.trim();

  const haystack = trigger.caseSensitive ? rawContent : rawContent.toLowerCase();
  const needle = trigger.caseSensitive ? rawKeyword : rawKeyword.toLowerCase();

  switch (trigger.matchMode) {
    case "starts_with":
      return haystack.startsWith(needle);
    case "contains":
      return haystack.includes(needle);
    case "exact":
    default:
      return haystack === needle;
  }
}

/**
 * Check channelScope condition.
 */
function matchesChannel(channel, conditions) {
  const scope = conditions?.channelScope || "all";
  if (scope === "all") return true;

  const channelIds = Array.isArray(conditions?.channelIds) ? conditions.channelIds : [];
  const isListed =
    channelIds.includes(channel.id) ||
    (channel.parentId && channelIds.includes(channel.parentId));

  if (scope === "allowed_only") return isListed;
  if (scope === "ignored_only") return !isListed;
  return true;
}

/**
 * Check targetScope (allowedRoleIds & ignoredRoleIds).
 */
function matchesMemberRoles(member, conditions) {
  if (!member) return false;
  const memberRoleIds = member.roles?.cache;
  if (!memberRoleIds) return false;

  const ignored = Array.isArray(conditions?.ignoredRoleIds) ? conditions.ignoredRoleIds : [];
  if (ignored.length > 0 && ignored.some((id) => memberRoleIds.has(id))) {
    return false;
  }

  const scope = conditions?.targetScope || "all";
  if (scope === "specific_roles") {
    const allowed = Array.isArray(conditions?.allowedRoleIds) ? conditions.allowedRoleIds : [];
    if (allowed.length === 0) return false;
    return allowed.some((id) => memberRoleIds.has(id));
  }

  return true;
}

/**
 * Check per-user cooldown for a rule.
 */
function checkAndSetCooldown(ruleId, userId, cooldownSeconds) {
  const seconds = Number(cooldownSeconds) || 0;
  if (seconds <= 0) return true;

  const key = `${ruleId}:${userId}`;
  const now = Date.now();
  const expiresAt = cooldownMap.get(key) || 0;
  if (now < expiresAt) return false;

  cooldownMap.set(key, now + seconds * 1000);
  return true;
}

/**
 * Resolve Role Hierarchy before add_role / remove_role.
 * Returns { ok: boolean, role?: Role, reason?: string }.
 */
async function validateRoleHierarchy(guild, roleId) {
  if (!roleId) return { ok: false, reason: "Missing roleId" };

  const botMember = guild.members.me || (await guild.members.fetchMe().catch(() => null));
  if (!botMember) return { ok: false, reason: "Bot member not found" };

  if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return { ok: false, reason: "Bot lacks ManageRoles permission" };
  }

  const role = guild.roles.cache.get(roleId) || (await guild.roles.fetch(roleId).catch(() => null));
  if (!role) return { ok: false, reason: `Role ${roleId} not found` };
  if (role.id === guild.id) return { ok: false, reason: "Cannot manage @everyone role" };
  if (role.managed) return { ok: false, reason: "Cannot manage integration-managed role" };

  if (botMember.roles.highest.position <= role.position) {
    return {
      ok: false,
      reason: `Role hierarchy check failed: bot highest role (${botMember.roles.highest.position}) <= target role (${role.position})`,
    };
  }

  return { ok: true, role };
}

/**
 * Interpolate template variables: {user}, {username}, {role}, {channel}
 */
function formatTemplate(template, ctx) {
  if (!template || typeof template !== "string") return "";
  const roleLabel = ctx.role ? ctx.role.name : "";
  return template
    .replace(/\{user\}/gi, `<@${ctx.user.id}>`)
    .replace(/\{username\}/gi, ctx.user.username || "")
    .replace(/\{role\}/gi, roleLabel)
    .replace(/\{channel\}/gi, `<#${ctx.channel.id}>`);
}

function parseHexColor(colorStr) {
  if (!colorStr || typeof colorStr !== "string") return 0xe63946;
  const cleaned = colorStr.replace(/^#/, "");
  const parsed = parseInt(cleaned, 16);
  return Number.isNaN(parsed) ? 0xe63946 : parsed;
}

async function safeReplyOrSend(message, payload, wasDeleted) {
  if (wasDeleted) {
    return message.channel.send(payload).catch(() => null);
  }
  try {
    return await message.reply(payload);
  } catch (err) {
    if (err.code === 50035 || err.code === 10008) {
      return message.channel.send(payload).catch(() => null);
    }
    throw err;
  }
}

/**
 * Execute a rule's actions sequentially.
 */
async function executeActions(client, message, member, rule) {
  const guild = message.guild;
  const actions = Array.isArray(rule.actions) ? rule.actions : [];
  if (actions.length === 0) return;

  // Pre-resolve first role action for {role} template variable if needed
  let contextRole = null;
  const firstRoleAction = actions.find((a) => (a.type === "add_role" || a.type === "remove_role") && a.roleId);
  if (firstRoleAction) {
    contextRole = guild.roles.cache.get(firstRoleAction.roleId) || null;
  }

  let triggerDeleted = false;

  for (const action of actions) {
    if (!action || !action.type) continue;

    try {
      switch (action.type) {
        case "add_role": {
          const check = await validateRoleHierarchy(guild, action.roleId);
          if (!check.ok) {
            logger.warn("AUTOMATION_ENGINE", `[${rule.name}] add_role skipped: ${check.reason}`);
            break;
          }
          contextRole = check.role;
          if (!member.roles.cache.has(check.role.id)) {
            await member.roles.add(check.role, `Automation Rule: ${rule.name}`);
          }
          break;
        }

        case "remove_role": {
          const check = await validateRoleHierarchy(guild, action.roleId);
          if (!check.ok) {
            logger.warn("AUTOMATION_ENGINE", `[${rule.name}] remove_role skipped: ${check.reason}`);
            break;
          }
          contextRole = check.role;
          if (member.roles.cache.has(check.role.id)) {
            await member.roles.remove(check.role, `Automation Rule: ${rule.name}`);
          }
          break;
        }

        case "reply_message": {
          const content = formatTemplate(action.messageContent, {
            user: message.author,
            member,
            guild,
            channel: message.channel,
            role: contextRole,
          });
          if (content.trim()) {
            await safeReplyOrSend(message, { content }, triggerDeleted);
          }
          break;
        }

        case "reply_embed": {
          const e = action.embed || {};
          const ctx = {
            user: message.author,
            member,
            guild,
            channel: message.channel,
            role: contextRole,
          };
          const embed = new EmbedBuilder().setColor(parseHexColor(e.color));
          if (e.title) embed.setTitle(formatTemplate(e.title, ctx));
          if (e.description) embed.setDescription(formatTemplate(e.description, ctx));
          if (e.footer) embed.setFooter({ text: formatTemplate(e.footer, ctx) });
          await safeReplyOrSend(message, { embeds: [embed] }, triggerDeleted);
          break;
        }

        case "send_dm": {
          const ctx = {
            user: message.author,
            member,
            guild,
            channel: message.channel,
            role: contextRole,
          };
          const content = formatTemplate(action.messageContent, ctx);
          if (content.trim()) {
            await message.author.send({ content }).catch(() => {});
          }
          break;
        }

        case "execute_command": {
          const rawCmd = String(action.commandName || "").trim();
          if (!rawCmd) break;
          const parts = rawCmd.split(/\s+/);
          const cmdName = parts[0].toLowerCase();
          const cmdArgs = parts.slice(1);
          const commandsDir = path.join(__dirname, "..", "..", "commands");
          const cmdPath = await findCommandFile(cmdName, commandsDir);
          if (cmdPath && checkCommandPermissions(member, message.channel, cmdName)) {
            const cmd = require(cmdPath);
            if (cmd && typeof cmd.execute === "function") {
              await cmd.execute(client, message, cmdArgs);
            }
          }
          break;
        }

        case "delete_trigger": {
          if (!triggerDeleted && message.deletable) {
            await message.delete().catch(() => {});
            triggerDeleted = true;
          }
          break;
        }
      }
    } catch (err) {
      logger.error("AUTOMATION_ENGINE", `Action "${action.type}" failed in rule "${rule.name}"`, err);
    }
  }
}

/**
 * Main entry point on messageCreate.
 * Order of checks:
 * 1. Guild + ignoreBots
 * 2. enabled & matchMode
 * 3. channelScope
 * 4. targetScope (allowedRoleIds & ignoredRoleIds)
 * 5. cooldownSeconds
 * 6. Role Hierarchy + sequential actions execution
 */
async function handleAutomationMessage(client, message) {
  try {
    if (!message || !message.guild || !message.channel || !message.author) return false;
    if (message.webhookId) return false;
    if (client.user && message.author.id === client.user.id) return false;

    const rules = await getGuildRules(message.guild.id);
    if (!rules || rules.length === 0) return false;

    let member = message.member;
    let executedAny = false;

    for (const rule of rules) {
      if (!rule.enabled) continue;

      const conditions = rule.conditions || {};
      const ignoreBots = conditions.ignoreBots !== false;
      if (message.author.bot && ignoreBots) continue;

      if (!matchesTrigger(message.content, rule.trigger)) continue;
      if (!matchesChannel(message.channel, conditions)) continue;

      if (!member) {
        member = await message.guild.members.fetch(message.author.id).catch(() => null);
      }
      if (!member) continue;

      if (!matchesMemberRoles(member, conditions)) continue;
      if (!checkAndSetCooldown(rule._id, message.author.id, conditions.cooldownSeconds)) continue;

      await executeActions(client, message, member, rule);
      executedAny = true;

      Automation.updateOne(
        { _id: rule._id },
        {
          $inc: { "stats.triggeredCount": 1 },
          $set: { "stats.lastTriggeredAt": new Date() },
        }
      ).catch((err) => {
        logger.error("AUTOMATION_ENGINE", `Failed to update stats for rule ${rule._id}`, err);
      });
    }

    return executedAny;
  } catch (err) {
    logger.error("AUTOMATION_ENGINE", "Error in handleAutomationMessage", err);
    return false;
  }
}

module.exports = {
  handleAutomationMessage,
  refreshCache,
  invalidateCache,
  matchesTrigger,
  validateRoleHierarchy,
  formatTemplate,
};

