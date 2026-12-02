const {
  ContainerBuilder,
  TextDisplayBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require("discord.js");
const emojis = require("../../data/emojis");
const { hasCommandAccess } = require("./roleAccess");
const configProvider = require("../../systems/core/configProvider");
const { t, getBotLang } = require("../core/i18n");

const activeRuns = new Map();
const CONCURRENCY = 10;
const PROGRESS_INTERVAL_MS = 5000;

function formatDuration(ms, lang = "ar") {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hUnit = lang === "en" ? "h" : "س";
  const mUnit = lang === "en" ? "m" : "د";
  const sUnit = lang === "en" ? "s" : "ث";
  if (hrs > 0) return `${hrs}${hUnit} ${mins}${mUnit} ${secs}${sUnit}`;
  if (mins > 0) return `${mins}${mUnit} ${secs}${sUnit}`;
  return `${secs}${sUnit}`;
}

async function runMassRole({ guild, executor, action, targetType, role, sendInitial, fallbackEdit }) {
  if (activeRuns.has(guild.id)) {
    return { alreadyRunning: true };
  }

  if (guild.memberCount > guild.members.cache.size) {
    await guild.members.fetch().catch(() => {});
  }

  let members = guild.members.cache;
  if (targetType === "humans") {
    members = members.filter((m) => !m.user.bot);
  } else if (targetType === "bots") {
    members = members.filter((m) => m.user.bot);
  }

  if (action === "give") {
    members = members.filter((m) => !m.roles.cache.has(role.id));
  } else {
    members = members.filter((m) => m.roles.cache.has(role.id));
  }

  const memberList = Array.from(members.values());
  const totalMembers = memberList.length;
  if (totalMembers === 0) {
    return { empty: true };
  }

  const lang = getBotLang(configProvider);
  const actionText = action === "give" ? t("admin.rm_action_give", lang) : t("admin.rm_action_remove", lang);
  const targetText = targetType === "all" ? t("admin.rm_target_all", lang) : targetType === "humans" ? t("admin.rm_target_humans", lang) : t("admin.rm_target_bots", lang);
  const startedAt = Date.now();
  const state = { cancelled: false };
  activeRuns.set(guild.id, state);

  function buildPanel(processed, total, success, failed, status) {
    const percentage = total > 0 ? Math.round((processed / total) * 100) : 0;
    const filled = Math.floor(percentage / 5);
    const progressBar = "█".repeat(filled) + "░".repeat(20 - filled);
    const statusEmoji =
      status === "done"
        ? emojis.success
        : status === "cancelled" || status === "error"
          ? emojis.error
          : `${emojis.loading}`;
    const statusText =
      status === "done"
        ? t("admin.rm_status_done", lang)
        : status === "cancelled"
          ? t("admin.rm_status_cancelled", lang)
          : status === "error"
            ? t("admin.rm_status_error", lang)
            : t("admin.rm_status_processing", lang);

    const elapsedMs = Date.now() - startedAt;
    const rateNum = elapsedMs > 1000 && processed > 0 ? processed / (elapsedMs / 1000) : 0;
    const rate = rateNum.toFixed(1);
    const remaining = Math.max(0, total - processed);
    const etaText =
      status === "processing" && rateNum > 0
        ? t("admin.rm_eta", lang, { time: formatDuration((remaining / rateNum) * 1000, lang) })
        : "";

    const content = t("admin.rm_panel", lang, {
      emoji: statusEmoji,
      action: actionText,
      roleName: role.name,
      target: targetText,
      roleId: role.id,
      bar: progressBar,
      pct: percentage,
      processed,
      total,
      success,
      okEmoji: emojis.success,
      failed,
      errEmoji: emojis.error,
      elapsed: formatDuration(elapsedMs, lang),
      rate,
      eta: etaText,
      status: statusText,
    });

    const container = new ContainerBuilder().addTextDisplayComponents(
      new TextDisplayBuilder().setContent(content)
    );

    if (status === "processing") {
      const stopRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("rolemultiple_stop")
          .setLabel(t("admin.rm_stop_btn", lang))
          .setStyle(ButtonStyle.Danger)
      );
      container.addActionRowComponents(stopRow);
    }

    return {
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    };
  }

  const progressMsg = await sendInitial(buildPanel(0, totalMembers, 0, 0, "processing"));
  const collector =
    progressMsg && typeof progressMsg.createMessageComponentCollector === "function"
      ? progressMsg.createMessageComponentCollector({
          filter: (i) => i.customId === "rolemultiple_stop",
          time: 24 * 60 * 60 * 1000,
        })
      : null;

  if (collector) {
    collector.on("collect", async (i) => {
      if (i.user.id !== executor.id && i.user.id !== guild.ownerId && !hasCommandAccess(i.member, "role")) {
        return i.reply({
          content: `${emojis.error} ${t("admin.rm_stop_denied", lang)}`,
          ephemeral: true,
        }).catch(() => {});
      }
      state.cancelled = true;
      await i.deferUpdate().catch(() => {});
    });
  }

  let processed = 0;
  let success = 0;
  let failed = 0;
  let index = 0;
  let lastUpdate = Date.now();
  let updating = false;

  async function safeEdit(payload) {
    if (progressMsg && typeof progressMsg.edit === "function") {
      await progressMsg.edit(payload).catch(async () => {
        if (fallbackEdit) await fallbackEdit(payload).catch(() => {});
      });
    } else if (fallbackEdit) {
      await fallbackEdit(payload).catch(() => {});
    }
  }

  async function maybeUpdatePanel() {
    const now = Date.now();
    if (updating || now - lastUpdate < PROGRESS_INTERVAL_MS) return;
    updating = true;
    lastUpdate = now;
    try {
      await safeEdit(buildPanel(processed, totalMembers, success, failed, "processing"));
    } finally {
      updating = false;
    }
  }

  async function worker() {
    while (!state.cancelled) {
      const currentIdx = index++;
      if (currentIdx >= totalMembers) break;
      const member = memberList[currentIdx];
      try {
        if (action === "give") {
          await member.roles.add(role, `Role multiple by ${executor.tag}`);
        } else {
          await member.roles.remove(role, `Role multiple by ${executor.tag}`);
        }
        success++;
      } catch {
        failed++;
      }
      processed++;
      await maybeUpdatePanel();
    }
  }

  try {
    const workers = Array.from({ length: Math.min(CONCURRENCY, totalMembers) }, () => worker());
    await Promise.all(workers);

    const finalStatus = state.cancelled ? "cancelled" : "done";
    await safeEdit(buildPanel(processed, totalMembers, success, failed, finalStatus));
  } finally {
    activeRuns.delete(guild.id);
    if (collector) collector.stop();
  }

  return { done: true, processed, success, failed, cancelled: state.cancelled };
}

module.exports = { runMassRole };

