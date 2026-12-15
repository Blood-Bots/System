const AutoInteraction = require('../../models/automation/AutoInteraction');
const path = require("path");
const fs = require("fs");

const interactionCache = new Map();

async function refreshCache(guildId) {
    try {
        const interactions = await AutoInteraction.find({ guildId, isEnabled: true });
        const guildMap = new Map();
        interactions.forEach(inter => {
            guildMap.set(inter.channelId, inter);
        });
        interactionCache.set(guildId, guildMap);
    } catch (err) {
        console.error(`[AUTO-INTERACTION] Cache refresh error for ${guildId}:`, err);
    }
}

async function handleInteraction(message) {
    if (!message) return;
    const guild = message.guild;
    const channel = message.channel;
    const author = message.author;
    if (!guild || !channel || !author || message.webhookId) return;

    const guildId = guild.id;
    const channelId = channel.id;

    if (!interactionCache.has(guildId)) {
        await refreshCache(guildId);
    }

    const guildMap = interactionCache.get(guildId);
    if (!guildMap || !guildMap.has(channelId)) return;

    const config = guildMap.get(channelId);

    if (author.bot && !config.replyToBots) return;
    
    if (author.id === message.client.user.id) return;

    const { reactions, message: textMessage, image } = config.actions;

    if (reactions && reactions.length > 0) {
        for (const emoji of reactions) {
            try {
                await message.react(emoji).catch(() => {});
            } catch (err) {}
        }
    }

    const sendOptions = {};
    if (textMessage) sendOptions.content = textMessage;
    
    if (image) {
        if (/^https?:\/\//i.test(image)) {
            sendOptions.files = [image];
        } else {
            const filePath = path.join(__dirname, "..", "..", "public", image.replace(/^\//, ''));
            if (fs.existsSync(filePath)) {
                sendOptions.files = [{
                    attachment: filePath,
                    name: path.basename(filePath)
                }];
            } else {
                console.warn(`[AUTO-INTERACTION] Image not found at ${filePath}`);
            }
        }
    }

    if (Object.keys(sendOptions).length > 0) {
        try {
            await message.channel.send(sendOptions);
        } catch (err) {
            console.error("[AUTO-INTERACTION] Send error:", err);
        }
    }
}

module.exports = {
    handleInteraction,
    refreshCache
};
