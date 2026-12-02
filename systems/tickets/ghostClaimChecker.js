const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  EmbedBuilder,
  MessageFlags
} = require("discord.js");
const configProvider = require("../core/configProvider");
const logger = require("../../utils/core/logger");
const emojis = require("../../data/emojis");
const { addPoints } = require("../core/statsSystem");
const {
  unclaimTicket,
  getClaimEntry,
  setClaimTimestamp,
  markClaimResponded,
  clearClaimTimestamp
} = require("./core/ticketUtils");
const { unclaimApplyTicket } = require("./apply/applyUtils");
const { unclaimGirlsApplyTicket } = require("./girlsApply/girlsApplyData");
const { getTicketLogChannelId } = require("./core/actions/ticketClose");
const { t, getBotLang } = require("../../utils/core/i18n");

const Ticket = require("../../models/tickets/Ticket");
const ApplyTicket = require("../../models/tickets/ApplyTicket");
const AdsTicket = require("../../models/tickets/AdsTicket");
const StaffTicket = require("../../models/tickets/StaffTicket");
const ResponsibilitiesTicket = require("../../models/tickets/ResponsibilitiesTicket");
const GirlsApplyTicket = require("../../models/tickets/GirlsApplyTicket");

const GHOST_CLAIM_LIMIT_MS = 10 * 60 * 1000;
let isCheckingGhostClaims = false;

function resolveTicketPanelConfig(ticket) {
  const type = (ticket.ticketType || "").toLowerCase();
  const isGirls = type.includes("girls") || type.includes("بنات") || ticket.applyType === "apply_girls" || ticket.applyType === "girls_verify";

  if (isGirls) {
    return {
      unclaimFn: unclaimGirlsApplyTicket,
      unclaimButtonId: "girls_apply:unclaim",
      claimButtonId: "girls_apply:claim",
      roles: [
        ...configProvider.getArray("GIRLS_APPLICATION_ROLE_ID"),
        ...configProvider.getArray("GIRLS_APPLY_MANAGEMENT_ROLE_ID")
      ]
    };
  }
  if (ticket.applyType) {
    return {
      unclaimFn: unclaimApplyTicket,
      unclaimButtonId: "apply:unclaim",
      claimButtonId: "apply:claim",
      roles: [
        ...configProvider.getArray("APPLY_ROLES"),
        ...configProvider.getArray("APPLY_MANAGEMENT_ROLE_ID")
      ]
    };
  }
  if (type === "ads") {
    const adsRole = configProvider.get("ADS_SUPPORT_ROLE_ID");
    return {
      unclaimFn: unclaimTicket,
      unclaimButtonId: "ticket:unclaim_interaction",
      claimButtonId: "ticket:claim_interaction",
      roles: [
        ...(adsRole ? [Array.isArray(adsRole) ? adsRole[0] : adsRole] : []),
        ...configProvider.getArray("ADS_MANAGEMENT_ROLE_ID")
      ]
    };
  }
  if (type === "responsibilities") {
    const respRole = configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID");
    return {
      unclaimFn: unclaimTicket,
      unclaimButtonId: "ticket:unclaim_interaction",
      claimButtonId: "ticket:claim_interaction",
      roles: [
        ...(respRole ? [Array.isArray(respRole) ? respRole[0] : respRole] : []),
        ...configProvider.getArray("RESPONSIBILITIES_MANAGEMENT_ROLE_ID")
      ]
    };
  }
  if (type === "staff") {
    return {
      unclaimFn: unclaimTicket,
      unclaimButtonId: "ticket:unclaim_interaction",
      claimButtonId: "ticket:claim_interaction",
      roles: [
        ...configProvider.getArray("STAFF_ROLES"),
        ...configProvider.getArray("STAFF_MANAGEMENT_ROLE_ID")
      ]
    };
  }
  return {
    unclaimFn: unclaimTicket,
    unclaimButtonId: "ticket:unclaim_interaction",
    claimButtonId: "ticket:claim_interaction",
    roles: [
      ...configProvider.getArray("SUPPORT_ROLES"),
      ...configProvider.getArray("TICKET_MANAGEMENT_ROLE_ID")
    ]
  };
}

function replaceUnclaimButtonInComponents(componentsJson, unclaimButtonId, claimButtonId) {
  let replaced = false;
  const walk = (node) => {
    if (!node || typeof node !== "object") return node;
    if (Array.isArray(node)) return node.map(walk);

    if (node.type === 2 && node.custom_id === unclaimButtonId) {
      replaced = true;
      return new ButtonBuilder()
        .setCustomId(claimButtonId)
        .setLabel(t("tickets.claim_btn", getBotLang(configProvider)))
        .setEmoji(emojis.ticketClaim)
        .setStyle(ButtonStyle.Success)
        .toJSON();
    }

    const copy = { ...node };
    if (Array.isArray(copy.components)) {
      copy.components = copy.components.map(walk);
    }
    return copy;
  };
  const updated = walk(componentsJson);
  return { updated, replaced };
}

async function resetControlPanelClaimButton(channel, recentMessages, unclaimButtonId, claimButtonId) {
  const candidates = [];
  if (recentMessages) {
    candidates.push(...recentMessages.values());
  }
  const topMessages = await channel.messages.fetch({ after: "0", limit: 15 }).catch(() => null);
  if (topMessages) {
    for (const m of topMessages.values()) {
      if (!candidates.some(c => c.id === m.id)) candidates.push(m);
    }
  }

  for (const msg of candidates) {
    if (!msg.author?.bot || !msg.components?.length) continue;
    const rawJson = msg.components.map(c => c.toJSON());
    const { updated, replaced } = replaceUnclaimButtonInComponents(rawJson, unclaimButtonId, claimButtonId);
    if (!replaced) continue;

    const editPayload = { components: updated };
    if (msg.flags?.has(MessageFlags.IsComponentsV2)) {
      editPayload.flags = MessageFlags.IsComponentsV2;
    }

    const edited = await msg.edit(editPayload).catch(err => {
      logger.warn("TICKETS", `Failed to reset claim button on panel ${msg.id}: ${err.message}`);
      return null;
    });
    if (edited) return true;
  }

  const fallbackRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(claimButtonId)
      .setLabel(t("tickets.claim_btn", getBotLang(configProvider)))
      .setEmoji(emojis.ticketClaim)
      .setStyle(ButtonStyle.Success)
  );
  await channel.send({ components: [fallbackRow] }).catch(() => {});
  return false;
}

async function checkGhostClaims(client) {
  if (isCheckingGhostClaims) return;
  isCheckingGhostClaims = true;

  try {
    const models = [Ticket, ApplyTicket, AdsTicket, StaffTicket, ResponsibilitiesTicket, GirlsApplyTicket];
    const results = await Promise.all(
      models.map(M => M.find({ closed: { $ne: true }, claimedBy: { $ne: null } }).lean().catch(() => []))
    );
    const claimedTickets = results.flat().filter(t => t && t.claimedBy);
    const now = Date.now();

    for (const ticket of claimedTickets) {
      try {
        const claimerId = ticket.claimedBy;
        let entry = getClaimEntry(ticket.channelId, claimerId);

        if (!entry) {
          setClaimTimestamp(ticket.channelId, claimerId);
          continue;
        }
        if (entry.responded) continue;
        if (now - entry.claimedAt < GHOST_CLAIM_LIMIT_MS) continue;

        const channel = await client.channels.fetch(ticket.channelId).catch(() => null);
        if (!channel || (channel.name && channel.name.startsWith("closed-"))) {
          clearClaimTimestamp(ticket.channelId);
          continue;
        }

        const messages = await channel.messages.fetch({ limit: 25 }).catch(() => null);
        const claimerResponded = messages
          ? messages.some(m => m.author?.id === claimerId && m.createdTimestamp >= entry.claimedAt)
          : false;

        if (claimerResponded) {
          markClaimResponded(ticket.channelId, claimerId);
          continue;
        }

        const panelConfig = resolveTicketPanelConfig(ticket);
        const updated = await panelConfig.unclaimFn(ticket.channelId, claimerId);
        if (!updated) continue;

        clearClaimTimestamp(ticket.channelId);

        for (const roleId of [...new Set(panelConfig.roles)]) {
          const cleanId = String(roleId || "").trim();
          if (!/^\d{17,20}$/.test(cleanId) || !channel.guild.roles.cache.has(cleanId)) continue;
          await channel.permissionOverwrites.edit(cleanId, { SendMessages: true }).catch(() => {});
        }
        await channel.permissionOverwrites.delete(claimerId).catch(() => {});

        await resetControlPanelClaimButton(channel, messages, panelConfig.unclaimButtonId, panelConfig.claimButtonId);

        const newPoints = await addPoints(claimerId, channel.guild.id, -1, { allowNegative: true });

        const lang = getBotLang(configProvider);
        await channel.send({
          content: `${emojis.ticketUnclaim} ${t("tickets.ghost_unclaimed", lang, { claimerId, userId: ticket.userId })}`
        }).catch(() => {});

        const logChannelId = getTicketLogChannelId(ticket);
        if (logChannelId) {
          const logChannel = await channel.guild.channels.fetch(logChannelId).catch(() => null);
          if (logChannel) {
            const logEmbed = new EmbedBuilder()
              .setColor(0xf39c12)
              .setTitle(t("tickets.ghost_log_title", lang, { emoji: emojis.warning }))
              .setDescription(
                t("tickets.ghost_log_desc", lang, {
                  claimerId,
                  channel: channel.name,
                  number: ticket.number || "N/A",
                  userId: ticket.userId,
                  points: newPoints !== null ? newPoints : t("tickets.points_unavailable", lang),
                })
              )
              .setTimestamp();
            await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
          }
        }
      } catch (err) {
        logger.error("TICKETS", `Error checking ghost claim for ${ticket.channelId}:`, err);
      }
    }
  } catch (err) {
    logger.error("TICKETS", "Error in checkGhostClaims:", err);
  } finally {
    isCheckingGhostClaims = false;
  }
}

function startGhostClaimChecker(client, intervalMs = 2 * 60 * 1000) {
  setTimeout(() => checkGhostClaims(client), 45000);
  setInterval(() => checkGhostClaims(client), intervalMs);
  logger.success("TICKETS", "Ghost Claim Auto-Unclaim Checker initialized (Check every 2m, Limit 10m without reply)");
}

module.exports = {
  checkGhostClaims,
  startGhostClaimChecker
};

