const fetch = require("node-fetch");
const http = require("http");
const logger = require("../../utils/core/logger");

const BLOOD_API_URL = (process.env.BLOOD_API_URL || "http://web.medal-labs.com:2666").replace(/\/$/, "");
const BLOOD_API_KEY = process.env.BLOOD_API_KEY || process.env.BRIDGE_API_KEY || "";
const apiAgent = new http.Agent({ keepAlive: true, family: 4, maxSockets: 20 });
const pendingMessageStats = new Map();

async function postJson(path, body) {
  const headers = { "Content-Type": "application/json" };
  if (BLOOD_API_KEY) headers["x-api-key"] = BLOOD_API_KEY;

  const response = await fetch(`${BLOOD_API_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    timeout: 15000,
    agent: apiAgent,
  });

  if (!response.ok) {
    throw new Error(`Blood-Api responded with ${response.status}`);
  }

  return response.json().catch(() => ({ ok: true }));
}

async function getCompatible(path) {
  const response = await fetch(`${BLOOD_API_URL}${path}`, {
    timeout: 15000,
    agent: apiAgent,
  });
  if (!response.ok) throw new Error(`Blood-Api compatible route responded with ${response.status}`);
  return response.json();
}

function bridgeKeyPath() {
  return encodeURIComponent(BLOOD_API_KEY || "no-key");
}

async function sendMessageStats({ userId, guildId, messages, type = "update" }) {
  const key = `${guildId}:${userId}`;
  const existing = pendingMessageStats.get(key);
  if (existing) {
    existing.payload = { type, guildId, messages };
    return;
  }

  const timer = setTimeout(async () => {
    const pending = pendingMessageStats.get(key);
    pendingMessageStats.delete(key);

    try {
      await postJson(`/api/system/users/${userId}/messages`, pending.payload);
    } catch (error) {
      const { total, daily, weekly } = pending.payload.messages;
      try {
        await getCompatible(`/api/bridge/${bridgeKeyPath()}/system/users/${userId}/messages/${guildId}/${total}/${daily}/${weekly}`);
      } catch (fallbackError) {
        logger.warn("BLOOD API", `Failed to send message stats for ${userId}: ${fallbackError.message}`);
      }
    }
  }, 2000);

  timer.unref?.();
  pendingMessageStats.set(key, {
    timer,
    payload: { type, guildId, messages },
  });
}

async function sendStaffChannelMessage({ channelId, content }) {
  const payload = {
    source: "Blood-System",
    type: "discord.channel_message",
    data: { channelId, content },
  };

  try {
    return await postJson("/api/events/staff", payload);
  } catch (error) {
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    return getCompatible(`/api/bridge/${bridgeKeyPath()}/events/staff/push/${encoded}`);
  }
}

module.exports = {
  sendMessageStats,
  sendStaffChannelMessage,
};
