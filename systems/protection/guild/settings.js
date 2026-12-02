const protectionType = "protection-guild-settings";
const reason = "Anti protection: unauthorized guild settings update";

function hasChanged(oldGuild, newGuild, snapshot) {
    const before = snapshot ? {
        verificationLevel: oldGuild.verificationLevel ?? snapshot.verificationLevel,
        explicitContentFilter: oldGuild.explicitContentFilter ?? snapshot.explicitContentFilter,
        defaultMessageNotifications: oldGuild.defaultMessageNotifications ?? snapshot.defaultMessageNotifications,
        afkChannelId: oldGuild.afkChannelId ?? snapshot.afkChannelId,
        afkTimeout: oldGuild.afkTimeout ?? snapshot.afkTimeout,
        systemChannelId: oldGuild.systemChannelId ?? snapshot.systemChannelId,
        rulesChannelId: oldGuild.rulesChannelId ?? snapshot.rulesChannelId,
        publicUpdatesChannelId: oldGuild.publicUpdatesChannelId ?? snapshot.publicUpdatesChannelId
    } : oldGuild;

    return (
        before.verificationLevel !== newGuild.verificationLevel ||
        before.explicitContentFilter !== newGuild.explicitContentFilter ||
        before.defaultMessageNotifications !== newGuild.defaultMessageNotifications ||
        before.afkChannelId !== newGuild.afkChannelId ||
        before.afkTimeout !== newGuild.afkTimeout ||
        before.systemChannelId !== newGuild.systemChannelId ||
        before.rulesChannelId !== newGuild.rulesChannelId ||
        before.publicUpdatesChannelId !== newGuild.publicUpdatesChannelId
    );
}

function restoreData(oldGuild, snapshot) {
    const data = {
        verificationLevel: oldGuild.verificationLevel ?? snapshot?.verificationLevel,
        explicitContentFilter: oldGuild.explicitContentFilter ?? snapshot?.explicitContentFilter,
        defaultMessageNotifications: oldGuild.defaultMessageNotifications ?? snapshot?.defaultMessageNotifications,
        afkChannel: oldGuild.afkChannelId ?? snapshot?.afkChannelId,
        afkTimeout: oldGuild.afkTimeout ?? snapshot?.afkTimeout,
        systemChannel: oldGuild.systemChannelId ?? snapshot?.systemChannelId,
        rulesChannel: oldGuild.rulesChannelId ?? snapshot?.rulesChannelId,
        publicUpdatesChannel: oldGuild.publicUpdatesChannelId ?? snapshot?.publicUpdatesChannelId
    };

    return Object.fromEntries(
        Object.entries(data).filter(([, value]) => value !== undefined && value !== null)
    );
}

module.exports = { protectionType, reason, hasChanged, restoreData };
