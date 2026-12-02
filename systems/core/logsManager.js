const initializedClients = new WeakSet();

async function fetchAuditLog(guild, type, timeout = 2000) {
    const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
    if (!me?.permissions.has('ViewAuditLog')) return null;
    await new Promise(resolve => setTimeout(resolve, timeout));
    const logs = await guild.fetchAuditLogs({ limit: 1, type }).catch(() => null);
    const entry = logs?.entries.first();
    return entry && Date.now() - entry.createdTimestamp < 10000 ? entry : null;
}

function initLogs(client) {
    if (!client || initializedClients.has(client)) return false;
    initializedClients.add(client);

    const logModules = [
        './logs/messageLogs',
        './logs/serverLogs',
        './logs/moderationLogs',
        './logs/channelLogs',
        './logs/roleLogs',
        './logs/emojiStickerLogs',
        './logs/voiceLogs',
        './logs/otherLogs'
    ];

    for (const modulePath of logModules) require(modulePath)(client, fetchAuditLog);
    return true;
}

module.exports = { initLogs, fetchAuditLog };
