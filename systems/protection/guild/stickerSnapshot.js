const stickerCache = new Map();

async function rememberSticker(sticker) {
    if (!sticker?.guild?.id || !sticker.id) return;

    const guildCache = stickerCache.get(sticker.guild.id) || new Map();
    const url = sticker.url;
    let buffer = null;

    if (url) {
        try {
            const res = await fetch(url);
            if (res.ok) {
                buffer = Buffer.from(await res.arrayBuffer());
            }
        } catch (error) {
            console.error(`[Sticker Cache] Failed to fetch sticker ${sticker.name} (${sticker.id}):`, error.message);
        }
    }

    guildCache.set(sticker.id, {
        name: sticker.name,
        description: sticker.description,
        tags: sticker.tags,
        buffer
    });

    stickerCache.set(sticker.guild.id, guildCache);
}

async function rememberAllStickers(client) {
    const stickers = [];
    for (const guild of client.guilds.cache.values()) {
        if (guild.stickers?.cache) {
            stickers.push(...guild.stickers.cache.values());
        }
    }

    const batchSize = 10;
    for (let i = 0; i < stickers.length; i += batchSize) {
        const batch = stickers.slice(i, i + batchSize);
        await Promise.all(batch.map((sticker) => rememberSticker(sticker)));
    }
}

function getStickerSnapshot(guildId, stickerId) {
    return stickerCache.get(guildId)?.get(stickerId) ?? null;
}

function forgetSticker(guildId, stickerId) {
    const guildCache = stickerCache.get(guildId);
    if (!guildCache) return;
    guildCache.delete(stickerId);
}

module.exports = {
    rememberSticker,
    rememberAllStickers,
    getStickerSnapshot,
    forgetSticker
};
