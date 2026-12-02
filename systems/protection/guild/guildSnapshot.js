const { fetchGuildAsset } = require("./assetData");

const snapshots = new Map();

function snapshotGuild(guild) {
    return {
        name: guild.name,
        icon: guild.icon ?? null,
        banner: guild.banner ?? null,
        splash: guild.splash ?? null,
        iconBuffer: null,
        bannerBuffer: null,
        splashBuffer: null,
        verificationLevel: guild.verificationLevel,
        explicitContentFilter: guild.explicitContentFilter,
        defaultMessageNotifications: guild.defaultMessageNotifications,
        afkChannelId: guild.afkChannelId ?? null,
        afkTimeout: guild.afkTimeout,
        systemChannelId: guild.systemChannelId ?? null,
        rulesChannelId: guild.rulesChannelId ?? null,
        publicUpdatesChannelId: guild.publicUpdatesChannelId ?? null
    };
}

async function cacheAssetBuffers(guild, snapshot, previous) {
    const assets = [
        { hashKey: "icon", bufferKey: "iconBuffer", type: "icon" },
        { hashKey: "banner", bufferKey: "bannerBuffer", type: "banner" },
        { hashKey: "splash", bufferKey: "splashBuffer", type: "splash" }
    ];

    for (const { hashKey, bufferKey, type } of assets) {
        const hash = snapshot[hashKey];

        if (!hash) {
            snapshot[bufferKey] = null;
            continue;
        }

        if (previous?.[hashKey] === hash && previous?.[bufferKey]) {
            snapshot[bufferKey] = previous[bufferKey];
            continue;
        }

        snapshot[bufferKey] = await fetchGuildAsset(guild, type);
    }
}

async function rememberGuild(guild) {
    if (!guild?.id) return;

    const previous = snapshots.get(guild.id);
    const snapshot = snapshotGuild(guild);

    await cacheAssetBuffers(guild, snapshot, previous);
    snapshots.set(guild.id, snapshot);
}

async function rememberAllGuilds(client) {
    for (const guild of client.guilds.cache.values()) {
        await rememberGuild(guild);
    }
}

function getSnapshot(guildId) {
    return snapshots.get(guildId) ?? null;
}

function mergeWithSnapshot(guild, snapshot) {
    if (!snapshot) return guild;

    return {
        ...guild,
        name: guild.name ?? snapshot.name,
        icon: guild.icon ?? snapshot.icon,
        banner: guild.banner ?? snapshot.banner,
        splash: guild.splash ?? snapshot.splash,
        verificationLevel: guild.verificationLevel ?? snapshot.verificationLevel,
        explicitContentFilter: guild.explicitContentFilter ?? snapshot.explicitContentFilter,
        defaultMessageNotifications: guild.defaultMessageNotifications ?? snapshot.defaultMessageNotifications,
        afkChannelId: guild.afkChannelId ?? snapshot.afkChannelId,
        afkTimeout: guild.afkTimeout ?? snapshot.afkTimeout,
        systemChannelId: guild.systemChannelId ?? snapshot.systemChannelId,
        rulesChannelId: guild.rulesChannelId ?? snapshot.rulesChannelId,
        publicUpdatesChannelId: guild.publicUpdatesChannelId ?? snapshot.publicUpdatesChannelId
    };
}

module.exports = {
    rememberGuild,
    rememberAllGuilds,
    getSnapshot,
    mergeWithSnapshot
};
