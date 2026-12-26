const express = require("express");
const mongoose = require("mongoose");
const { PermissionFlagsBits } = require("discord.js");
const configProvider = require("../../core/configProvider");
const { getCommonData } = require("../middlewares");
const { isValidDiscordId } = require("../middleware/security");
const Automation = require("../../../models/automation/Automation");
const AutomationAuditLog = require("../../../models/automation/AutomationAuditLog");
const automationEngine = require("../../automation/automationEngine");
const discordLogger = require("../../../utils/core/discordLogger");

const VALID_MATCH_MODES = new Set(["exact", "starts_with", "contains"]);
const VALID_TARGET_SCOPES = new Set(["all", "specific_roles"]);
const VALID_CHANNEL_SCOPES = new Set(["all", "allowed_only", "ignored_only"]);
const VALID_ACTION_TYPES = new Set([
  "add_role",
  "remove_role",
  "reply_message",
  "reply_embed",
  "send_dm",
  "execute_command",
  "delete_trigger",
]);

function checkGuildManager(client) {
  return async (req, res, next) => {
    const isApi = req.path.startsWith("/api/");
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      if (isApi) return res.status(401).json({ ok: false, error: "Unauthorized" });
      return res.redirect("/login");
    }

    const guildId = req.params.guildId || configProvider.get("GUILD_ID") || client.guilds.cache.first()?.id;
    if (!guildId || !isValidDiscordId(String(guildId))) {
      if (isApi) return res.status(400).json({ ok: false, error: "Invalid guildId" });
      return res.status(400).send("Invalid guildId");
    }

    try {
      const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
      if (!guild) {
        if (isApi) return res.status(404).json({ ok: false, error: "Guild not found" });
        return res.status(404).send("Guild not found");
      }

      const member =
        guild.members.cache.get(req.user.id) || (await guild.members.fetch(req.user.id).catch(() => null));

      const hasPerm = Boolean(
        member &&
          (member.permissions.has(PermissionFlagsBits.Administrator) ||
            member.permissions.has(PermissionFlagsBits.ManageGuild))
      );

      if (!hasPerm) {
        if (isApi) return res.status(403).json({ ok: false, error: "Forbidden: Requires ManageGuild or Administrator" });
        return res.status(403).render("access-denied");
      }

      req.targetGuildId = guildId;
      req.targetGuild = guild;
      next();
    } catch (err) {
      console.error("[AUTOMATIONS AUTH ERROR]", err);
      if (isApi) return res.status(500).json({ ok: false, error: "Internal Server Error" });
      res.status(500).send("Internal Server Error");
    }
  };
}

function sanitizeIdArray(arr) {
  if (!Array.isArray(arr)) return [];
  const unique = new Set();
  for (const item of arr) {
    const str = String(item || "").trim();
    if (isValidDiscordId(str)) unique.add(str);
  }
  return Array.from(unique);
}

function validateAndBuildPayload(body, isPartial = false) {
  const errors = [];
  const update = {};

  if (!isPartial || body.name !== undefined) {
    const name = String(body.name || "").trim();
    if (!name) errors.push("اسم القاعدة مطلوب");
    else if (name.length > 100) errors.push("اسم القاعدة يجب ألا يتجاوز 100 حرف");
    else update.name = name;
  }

  if (body.enabled !== undefined) {
    update.enabled = Boolean(body.enabled);
  } else if (!isPartial) {
    update.enabled = true;
  }

  if (!isPartial || body.trigger !== undefined) {
    const trig = body.trigger || {};
    const keyword = String(trig.keyword || "").trim();
    const matchMode = String(trig.matchMode || "exact").trim();
    const caseSensitive = Boolean(trig.caseSensitive);

    if (!keyword) errors.push("كلمة التفعيل (Keyword) مطلوبة");
    else if (keyword.length > 200) errors.push("كلمة التفعيل يجب ألا تتجاوز 200 حرف");

    if (!VALID_MATCH_MODES.has(matchMode)) errors.push("نمط المطابقة غير صالح");

    update.trigger = { keyword, matchMode, caseSensitive };
  }

  if (!isPartial || body.conditions !== undefined) {
    const cond = body.conditions || {};
    const targetScope = String(cond.targetScope || "all").trim();
    const channelScope = String(cond.channelScope || "all").trim();
    const cooldownSeconds = Number(cond.cooldownSeconds || 0);

    if (!VALID_TARGET_SCOPES.has(targetScope)) errors.push("نطاق الرتب غير صالح");
    if (!VALID_CHANNEL_SCOPES.has(channelScope)) errors.push("نطاق الرومات غير صالح");
    if (Number.isNaN(cooldownSeconds) || cooldownSeconds < 0 || cooldownSeconds > 86400) {
      errors.push("مدة التهدئة (Cooldown) يجب أن تكون بين 0 و 86400 ثانية");
    }

    const allowedRoleIds = sanitizeIdArray(cond.allowedRoleIds);
    const ignoredRoleIds = sanitizeIdArray(cond.ignoredRoleIds);
    const channelIds = sanitizeIdArray(cond.channelIds);

    if (targetScope === "specific_roles" && allowedRoleIds.length === 0) {
      errors.push("يجب تحديد رتبة واحدة على الأقل عند اختيار رتب محددة");
    }
    if ((channelScope === "allowed_only" || channelScope === "ignored_only") && channelIds.length === 0) {
      errors.push("يجب تحديد روم واحد على الأقل عند تقييد الرومات");
    }

    update.conditions = {
      targetScope,
      allowedRoleIds,
      ignoredRoleIds,
      channelScope,
      channelIds,
      ignoreBots: cond.ignoreBots !== undefined ? Boolean(cond.ignoreBots) : true,
      cooldownSeconds: Math.floor(cooldownSeconds),
    };
  }

  if (!isPartial || body.actions !== undefined) {
    const rawActions = Array.isArray(body.actions) ? body.actions : [];
    if (rawActions.length === 0) {
      errors.push("يجب إضافة إجراء واحد على الأقل");
    } else if (rawActions.length > 15) {
      errors.push("الحد الأقصى للإجراءات هو 15 إجراء لكل قاعدة");
    } else {
      const sanitizedActions = [];
      rawActions.forEach((act, idx) => {
        const type = String(act?.type || "").trim();
        if (!VALID_ACTION_TYPES.has(type)) {
          errors.push(`نوع الإجراء #${idx + 1} غير صالح`);
          return;
        }
        const entry = {
          type,
          roleId: "",
          messageContent: "",
          embed: { title: "", description: "", color: "#e63946", footer: "" },
          commandName: "",
        };

        if (type === "add_role" || type === "remove_role") {
          const roleId = String(act.roleId || "").trim();
          if (!isValidDiscordId(roleId)) {
            errors.push(`الإجراء #${idx + 1}: يرجى اختيار رتبة صالحة`);
            return;
          }
          entry.roleId = roleId;
        } else if (type === "reply_message" || type === "send_dm") {
          const msg = String(act.messageContent || "").trim();
          if (!msg) {
            errors.push(`الإجراء #${idx + 1}: نص الرسالة مطلوب`);
            return;
          }
          entry.messageContent = msg.slice(0, 2000);
        } else if (type === "reply_embed") {
          const emb = act.embed || {};
          const title = String(emb.title || "").trim().slice(0, 256);
          const description = String(emb.description || "").trim().slice(0, 4000);
          const color = /^#[0-9a-fA-F]{6}$/.test(String(emb.color || "")) ? emb.color : "#e63946";
          const footer = String(emb.footer || "").trim().slice(0, 512);
          if (!title && !description) {
            errors.push(`الإجراء #${idx + 1}: الإيمبد يجب أن يحتوي على عنوان أو وصف`);
            return;
          }
          entry.embed = { title, description, color, footer };
        } else if (type === "execute_command") {
          const cmd = String(act.commandName || "").trim().slice(0, 100);
          if (!cmd) {
            errors.push(`الإجراء #${idx + 1}: اسم الأمر مطلوب`);
            return;
          }
          entry.commandName = cmd;
        }

        sanitizedActions.push(entry);
      });
      update.actions = sanitizedActions;
    }
  }

  return { errors, update };
}

async function recordAuditLog(client, { guildId, automationId, automationName, action, user, details }) {
  try {
    const actorTag = user?.username || user?.globalName || user?.id || "Unknown";
    await AutomationAuditLog.create({
      guildId,
      automationId: automationId ? String(automationId) : null,
      automationName: automationName || "",
      action,
      actorId: user?.id || "unknown",
      actorTag,
      details: details || {},
    });

    const actionLabels = {
      create: "إنشاء قاعدة أتمتة",
      update: "تعديل قاعدة أتمتة",
      toggle: "تغيير حالة قاعدة أتمتة",
      delete: "حذف قاعدة أتمتة",
    };

    discordLogger
      .sendLog(client, guildId, "automationUpdate", {
        title: `⚙️ ${actionLabels[action] || "تحديث الأتمتة"}`,
        description: `تم تنفيذ العملية بواسطة <@${user?.id || "0"}>`,
        fields: [
          { name: "القاعدة", value: automationName || "غير محدد" },
          { name: "العملية", value: action },
        ],
        footer: `Blood System Automation • ${actorTag}`,
      })
      .catch(() => {});
  } catch (err) {
    console.error("[AUTOMATION AUDIT LOG ERROR]", err);
  }
}

module.exports = (client) => {
  const router = express.Router();
  const guard = checkGuildManager(client);

  // Dashboard View
  router.get("/dashboard/automations", guard, async (req, res) => {
    try {
      const guildId = req.targetGuildId;
      const [automations, auditLogs, commonData] = await Promise.all([
        Automation.find({ guildId }).sort({ createdAt: -1 }).lean(),
        AutomationAuditLog.find({ guildId }).sort({ createdAt: -1 }).limit(15).lean(),
        getCommonData(client),
      ]);

      res.render("automations", {
        user: req.user,
        active: "automations",
        guildId,
        automations,
        auditLogs,
        ...commonData,
      });
    } catch (err) {
      console.error("[DASHBOARD AUTOMATIONS GET ERROR]", err);
      res.status(500).send("Internal Server Error");
    }
  });

  // API: List automations for a guild
  router.get("/api/guilds/:guildId/automations", guard, async (req, res) => {
    try {
      const guildId = req.targetGuildId;
      const [automations, auditLogs] = await Promise.all([
        Automation.find({ guildId }).sort({ createdAt: -1 }).lean(),
        AutomationAuditLog.find({ guildId }).sort({ createdAt: -1 }).limit(20).lean(),
      ]);
      res.json({ ok: true, automations, auditLogs });
    } catch (err) {
      console.error("[API AUTOMATIONS LIST ERROR]", err);
      res.status(500).json({ ok: false, error: "Internal Server Error" });
    }
  });

  // API: Create automation
  router.post("/api/guilds/:guildId/automations", guard, async (req, res) => {
    try {
      const guildId = req.targetGuildId;
      const { errors, update } = validateAndBuildPayload(req.body, false);
      if (errors.length > 0) {
        return res.status(400).json({ ok: false, error: errors[0], errors });
      }

      const doc = await Automation.create({
        guildId,
        ...update,
        createdBy: req.user.id,
        updatedBy: req.user.id,
      });

      await automationEngine.refreshCache(guildId);
      await recordAuditLog(client, {
        guildId,
        automationId: doc._id,
        automationName: doc.name,
        action: "create",
        user: req.user,
        details: { keyword: doc.trigger.keyword, matchMode: doc.trigger.matchMode },
      });

      res.status(201).json({ ok: true, automation: doc });
    } catch (err) {
      console.error("[API AUTOMATIONS CREATE ERROR]", err);
      res.status(500).json({ ok: false, error: "Failed to create automation" });
    }
  });

  // API: Update / Toggle automation
  router.patch("/api/guilds/:guildId/automations/:id", guard, async (req, res) => {
    try {
      const guildId = req.targetGuildId;
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ ok: false, error: "Invalid automation ID" });
      }

      const existing = await Automation.findOne({ _id: id, guildId });
      if (!existing) {
        return res.status(404).json({ ok: false, error: "Automation rule not found" });
      }

      const isToggleOnly =
        Object.keys(req.body).length === 1 && req.body.enabled !== undefined;

      const { errors, update } = validateAndBuildPayload(req.body, true);
      if (errors.length > 0) {
        return res.status(400).json({ ok: false, error: errors[0], errors });
      }

      update.updatedBy = req.user.id;
      const updated = await Automation.findOneAndUpdate(
        { _id: id, guildId },
        { $set: update },
        { returnDocument: "after" }
      ).lean();

      await automationEngine.refreshCache(guildId);
      await recordAuditLog(client, {
        guildId,
        automationId: updated._id,
        automationName: updated.name,
        action: isToggleOnly ? "toggle" : "update",
        user: req.user,
        details: isToggleOnly ? { enabled: updated.enabled } : { keyword: updated.trigger?.keyword },
      });

      res.json({ ok: true, automation: updated });
    } catch (err) {
      console.error("[API AUTOMATIONS PATCH ERROR]", err);
      res.status(500).json({ ok: false, error: "Failed to update automation" });
    }
  });

  // API: Delete automation
  router.delete("/api/guilds/:guildId/automations/:id", guard, async (req, res) => {
    try {
      const guildId = req.targetGuildId;
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ ok: false, error: "Invalid automation ID" });
      }

      const deleted = await Automation.findOneAndDelete({ _id: id, guildId }).lean();
      if (!deleted) {
        return res.status(404).json({ ok: false, error: "Automation rule not found" });
      }

      await automationEngine.refreshCache(guildId);
      await recordAuditLog(client, {
        guildId,
        automationId: deleted._id,
        automationName: deleted.name,
        action: "delete",
        user: req.user,
        details: { keyword: deleted.trigger?.keyword },
      });

      res.json({ ok: true });
    } catch (err) {
      console.error("[API AUTOMATIONS DELETE ERROR]", err);
      res.status(500).json({ ok: false, error: "Failed to delete automation" });
    }
  });

  return router;
};

