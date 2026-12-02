function assetUrl(guild, type) {
    const hashFields = { icon: "icon", banner: "banner", splash: "splash" };
    const hash = guild[hashFields[type]];
    if (!hash) return null;

    const ext = hash.startsWith("a_") ? "gif" : "png";

    if (typeof guild.iconURL === "function") {
        if (type === "icon") {
            return guild.iconURL({ size: 4096, extension: ext });
        }
        if (type === "banner" && typeof guild.bannerURL === "function") {
            return guild.bannerURL({ size: 4096, extension: ext });
        }
        if (type === "splash" && typeof guild.splashURL === "function") {
            return guild.splashURL({ size: 4096, extension: ext });
        }
    }

    const folders = { icon: "icons", banner: "banners", splash: "splashes" };
    return `https://cdn.discordapp.com/${folders[type]}/${guild.id}/${hash}.${ext}?size=1024`;
}

async function fetchAssetFromUrl(url, guildId, type) {
    if (!url) return null;

    const attempts = [url];
    if (url.includes("size=")) {
        attempts.push(url.replace(/size=\d+/, "size=1024"));
        attempts.push(url.replace(/size=\d+/, "size=256"));
        attempts.push(url.replace(/\?size=\d+/, ""));
    }

    for (const attempt of attempts) {
        try {
            const res = await fetch(attempt);
            if (res.ok) {
                return Buffer.from(await res.arrayBuffer());
            }
        } catch (error) {
            console.error(`[Asset Cache] Failed to fetch asset ${type} from ${attempt}:`, error.message);
        }
    }

    console.warn(`[guild-protection] failed to cache guild ${type} (${guildId})`);
    return null;
}

async function fetchGuildAsset(guild, type) {
    return fetchAssetFromUrl(assetUrl(guild, type), guild.id, type);
}

async function resolveGuildAsset(guild, snapshot, type) {
    const hashField = type === "splash" ? "splash" : type;
    const hash = guild[hashField] ?? snapshot?.[hashField] ?? null;

    if (!hash) return null;

    const bufferKeys = { icon: "iconBuffer", banner: "bannerBuffer", splash: "splashBuffer" };
    const bufferKey = bufferKeys[type];

    if (snapshot?.[hashField] === hash && snapshot?.[bufferKey]) {
        return snapshot[bufferKey];
    }

    const source = guild[hashField] ? guild : { id: guild.id, [hashField]: hash };
    return fetchGuildAsset(source, type);
}

async function guildIconBuffer(guild, snapshot) {
    const buffer = await resolveGuildAsset(guild, snapshot, "icon");
    return buffer === null && (guild.icon ?? snapshot?.icon) ? undefined : buffer;
}

async function guildBannerBuffer(guild, snapshot) {
    const buffer = await resolveGuildAsset(guild, snapshot, "banner");
    return buffer === null && (guild.banner ?? snapshot?.banner) ? undefined : buffer;
}

async function guildInviteBannerBuffer(guild, snapshot) {
    const buffer = await resolveGuildAsset(guild, snapshot, "splash");
    return buffer === null && (guild.splash ?? snapshot?.splash) ? undefined : buffer;
}

module.exports = {
    fetchGuildAsset,
    guildIconBuffer,
    guildBannerBuffer,
    guildInviteBannerBuffer
};
