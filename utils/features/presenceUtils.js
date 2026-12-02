function normalizeStatus(value) {
  const status = String(value || "").toLowerCase();
  return ["online", "idle", "dnd", "offline"].includes(status) ? status.toUpperCase() : null;
}

function getTargetPresenceStatus(client, guild, userId) {
  const presences = [];
  const addGuildPresence = (currentGuild) => {
    if (!currentGuild) return;
    const presence = currentGuild.presences?.cache?.get(userId);
    const memberPresence = currentGuild.members?.cache?.get(userId)?.presence;
    if (presence) presences.push(presence);
    if (memberPresence) presences.push(memberPresence);
  };
  addGuildPresence(guild);
  for (const currentGuild of client?.guilds?.cache?.values?.() || []) {
    if (currentGuild.id !== guild?.id) addGuildPresence(currentGuild);
  }
  for (const presence of presences) {
    const direct = normalizeStatus(presence.status);
    if (direct) return direct;
    const deviceStatuses = Object.values(presence.clientStatus || {})
      .map(normalizeStatus)
      .filter(Boolean);
    if (deviceStatuses.includes("DND")) return "DND";
    if (deviceStatuses.includes("IDLE")) return "IDLE";
    if (deviceStatuses.includes("ONLINE")) return "ONLINE";
  }
  return "OFFLINE";
}

module.exports = { getTargetPresenceStatus };
