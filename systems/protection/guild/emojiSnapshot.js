const emojiCache = new Map();

async function rememberEmoji(emoji) {
    if (!emoji?.guild?.id || !emoji.id) return;

    const guildCache = emojiCache.get(emoji.guild.id) || new Map();
    const url = emoji.imageURL({ size: 128 });
    let buffer = null;

    if (url) {
        try {
            const res = await fetch(url);
            if (res.ok) {
                buffer = Buffer.from(await res.arrayBuffer());
            }
        } catch (error) {
            console.error(`[Emoji Cache] Failed to fetch emoji ${emoji.name} (${emoji.id}):`, error.message);
        }
    }

    guildCache.set(emoji.id, {
        name: emoji.name,
        animated: emoji.animated,
        buffer
    });

    emojiCache.set(emoji.guild.id, guildCache);
}

async function rememberAllEmojis(client) {
    const emojis = [];
    for (const guild of client.guilds.cache.values()) {
        emojis.push(...guild.emojis.cache.values());
    }

    const batchSize = 10;
    for (let i = 0; i < emojis.length; i += batchSize) {
        const batch = emojis.slice(i, i + batchSize);
        await Promise.all(batch.map((emoji) => rememberEmoji(emoji)));
    }
}

function getEmojiSnapshot(guildId, emojiId) {
    return emojiCache.get(guildId)?.get(emojiId) ?? null;
}

function forgetEmoji(guildId, emojiId) {
    const guildCache = emojiCache.get(guildId);
    if (!guildCache) return;
    guildCache.delete(emojiId);
}

module.exports = {
    rememberEmoji,
    rememberAllEmojis,
    getEmojiSnapshot,
    forgetEmoji
};
