const { sendLog, formatLogDate } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const emojis = require('../../../data/emojis');

function emojiImage(emoji) {
    if (!emoji?.id) return null;
    return `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}?size=256&quality=lossless`;
}

module.exports = (client, fetchAuditLog) => {
    client.on('emojiCreate', async (emoji) => {
        const entry = await fetchAuditLog(emoji.guild, AuditLogEvent.EmojiCreate);
        await sendLog(client, emoji.guild.id, "emoji_created", {
            title: "😃 Emoji Created",
            thumbnail: emojiImage(emoji),
            description: `**Emoji:** ${emoji} (${emoji.name})${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Emoji Create • ${formatLogDate()}`
        });
    });

    client.on('emojiDelete', async (emoji) => {
        const entry = await fetchAuditLog(emoji.guild, AuditLogEvent.EmojiDelete);
        await sendLog(client, emoji.guild.id, "emoji_deleted", {
            title: `${emojis.ticketDelete} Emoji Deleted`,
            thumbnail: emojiImage(emoji),
            description: `**Emoji Name:** \`${emoji.name}\`${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Emoji Delete • ${formatLogDate()}`
        });
    });

    client.on('emojiUpdate', async (oldE, newE) => {
        const entry = await fetchAuditLog(newE.guild, AuditLogEvent.EmojiUpdate);
        await sendLog(client, newE.guild.id, "emoji_updated", {
            title: "📝 Emoji Updated",
            thumbnail: emojiImage(newE),
            description: `**Emoji:** ${newE}\n**Before:** \`${oldE.name}\`\n**After:** \`${newE.name}\`${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Emoji Update • ${formatLogDate()}`
        });
    });

    client.on('stickerCreate', async (sticker) => {
        const entry = await fetchAuditLog(sticker.guild, AuditLogEvent.StickerCreate);
        await sendLog(client, sticker.guild.id, "sticker_created", {
            title: "🏷️ Sticker Created",
            thumbnail: sticker.url,
            description: `**Sticker Name:** \`${sticker.name}\`${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Sticker Create • ${formatLogDate()}`
        });
    });

    client.on('stickerDelete', async (sticker) => {
        const entry = await fetchAuditLog(sticker.guild, AuditLogEvent.StickerDelete);
        await sendLog(client, sticker.guild.id, "sticker_deleted", {
            title: `${emojis.ticketDelete} Sticker Deleted`,
            description: `**Sticker Name:** \`${sticker.name}\`${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Sticker Delete • ${formatLogDate()}`
        });
    });

    client.on('stickerUpdate', async (oldS, newS) => {
        const entry = await fetchAuditLog(newS.guild, AuditLogEvent.StickerUpdate);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();

        if (oldS.name !== newS.name) await sendLog(client, newS.guild.id, "sticker_name_updated", { title: "📝 Sticker Name Updated", thumbnail: newS.url, description: `**Before:** \`${oldS.name}\`\n**After:** \`${newS.name}\`\n**By:** ${executor}`, footer: `Logs - Sticker Update • ${dateFooter}` });
        if (oldS.description !== newS.description) await sendLog(client, newS.guild.id, "sticker_description_updated", { title: "📝 Sticker Description Updated", thumbnail: newS.url, description: `**Sticker:** \`${newS.name}\`\n**By:** ${executor}`, footer: `Logs - Sticker Update • ${dateFooter}` });
        if (oldS.tags !== newS.tags) await sendLog(client, newS.guild.id, "sticker_tags_updated", { title: "🏷️ Sticker Tags Updated", thumbnail: newS.url, description: `**Sticker:** \`${newS.name}\`\n**Before:** \`${oldS.tags}\`\n**After:** \`${newS.tags}\`\n**By:** ${executor}`, footer: `Logs - Sticker Update • ${dateFooter}` });
    });
};
