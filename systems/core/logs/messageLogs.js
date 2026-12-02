const { sendLog } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const emojis = require('../../../data/emojis');

module.exports = (client, fetchAuditLog) => {
    client.on('messageDelete', async (message) => {
        if (message.partial) {
            message = await message.fetch().catch(() => null);
        }
        if (!message || !message.guild || !message.author || message.author.bot) return;

        const entry = await fetchAuditLog(message.guild, AuditLogEvent.MessageDelete, 500);
        const executor = (entry?.target?.id && message.author?.id && entry.target.id === message.author.id) ? entry.executor : null;
        const avatarUrl = message.author.displayAvatarURL({ extension: 'png', size: 256 });
        const nowUnix = Math.floor(Date.now() / 1000);

        const fields = [
            { 
                name: '💬 Message Content', 
                value: message.content ? `\`\`\`\n${message.content.substring(0, 1000)}\n\`\`\`` : '*(No text content)*', 
                inline: false 
            }
        ];

        if (message.attachments.size > 0) {
            fields.push({ 
                name: '📎 Attachments', 
                value: message.attachments.map(a => `[${a.name}](${a.url})`).join('\n'), 
                inline: false 
            });
        }

        if (executor && executor.id !== message.author.id) {
            fields.unshift({
                name: '🛡️ Moderation Info',
                value: `**Deleted By:** ${executor} (${executor.id})`,
                inline: false
            });
        }

        await sendLog(client, message.guild.id, "message_deleted", {
            title: `${emojis.ticketDelete} Message has been deleted`,
            thumbnail: avatarUrl,
            description: `**User:** ${message.author} (${message.author.id})\n**Channel:** ${message.channel}`,
            fields: fields,
            footer: `Logs - Message Delete • <t:${nowUnix}:F>`
        });
    });

    client.on('messageUpdate', async (oldM, newM) => {
        if (newM.partial) {
            newM = await newM.fetch().catch(() => null);
        }
        if (!newM || !newM.guild || !newM.author || newM.author.bot) return;

        if (oldM.partial) {
            oldM = await oldM.fetch().catch(() => null);
        }

        if (oldM && oldM.content === newM.content && oldM.embeds?.length !== newM.embeds?.length) return;

        const nowUnix = Math.floor(Date.now() / 1000);

        if (!oldM || oldM.content !== newM.content) {
            const avatarUrl = newM.author.displayAvatarURL({ extension: 'png', size: 256 });
            const oldText = oldM?.content || '*(Uncached or Empty)*';
            const newText = newM.content || '*(Empty)*';

            await sendLog(client, newM.guild.id, "message_edited", {
                title: `${emojis.ticketRename} Message has been edited`,
                thumbnail: avatarUrl,
                description: `**User:** ${newM.author} (${newM.author.id})\n**Channel:** ${newM.channel}\n**Jump to Message:** [Click Here](${newM.url})`,
                fields: [
                    {
                        name: '📝 Old Content',
                        value: `\`\`\`\n${oldText.substring(0, 1000)}\n\`\`\``,
                        inline: false
                    },
                    {
                        name: '📝 New Content',
                        value: `\`\`\`\n${newText.substring(0, 1000)}\n\`\`\``,
                        inline: false
                    }
                ],
                footer: `Logs - Message Edit • <t:${nowUnix}:F>`
            });
        }
        
        if (oldM && !oldM.pinned && newM.pinned) {
            await sendLog(client, newM.guild.id, "message_pinned", {
                title: `${emojis.pin} Message Pinned`,
                thumbnail: newM.author.displayAvatarURL({ extension: 'png', size: 256 }),
                description: `**User:** ${newM.author} (${newM.author.id})\n**Channel:** ${newM.channel}\n**Message:** [View](${newM.url})`,
                footer: `Logs - Message Pinned • <t:${nowUnix}:F>`
            });
        }
        if (oldM && oldM.pinned && !newM.pinned) {
            await sendLog(client, newM.guild.id, "message_unpinned", {
                title: `${emojis.pin} Message Unpinned`,
                thumbnail: newM.author.displayAvatarURL({ extension: 'png', size: 256 }),
                description: `**User:** ${newM.author} (${newM.author.id})\n**Channel:** ${newM.channel}\n**Message:** [View](${newM.url})`,
                footer: `Logs - Message Unpinned • <t:${nowUnix}:F>`
            });
        }
    });

    client.on('messageDeleteBulk', async (messages) => {
        const first = messages.first();
        if (!first || !first.guild) return;
        const nowUnix = Math.floor(Date.now() / 1000);

        await sendLog(client, first.guild.id, "messages_bulk_deleted", {
            title: "🧹 Messages Bulk Deleted",
            description: `**Channel:** ${first.channel}\n**Total Messages:** ${messages.size}`,
            footer: `Logs - Message Delete Bulk • <t:${nowUnix}:F>`
        });
    });

    client.on('messageReactionAdd', async (reaction, user) => {
        if (reaction.partial) await reaction.fetch().catch(() => null);
        if (user?.partial) await user.fetch().catch(() => null);
        if (!reaction.message.guild || !user || user.bot) return;
        const nowUnix = Math.floor(Date.now() / 1000);

        await sendLog(client, reaction.message.guild.id, "reaction_added", {
            title: "😃 Reaction Added",
            thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
            description: `**User:** ${user} (${user.id})\n**Channel:** ${reaction.message.channel}\n**Emoji:** ${reaction.emoji}\n**Message:** [Jump to Message](${reaction.message.url})`,
            footer: `Logs - Reaction Add • <t:${nowUnix}:F>`
        });
    });

    client.on('messageReactionRemove', async (reaction, user) => {
        if (reaction.partial) await reaction.fetch().catch(() => null);
        if (user?.partial) await user.fetch().catch(() => null);
        if (!reaction.message.guild || !user || user.bot) return;
        const nowUnix = Math.floor(Date.now() / 1000);

        await sendLog(client, reaction.message.guild.id, "reaction_removed", {
            title: `${emojis.ticketDelete} Reaction Removed`,
            thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
            description: `**User:** ${user} (${user.id})\n**Channel:** ${reaction.message.channel}\n**Emoji:** ${reaction.emoji}\n**Message:** [Jump to Message](${reaction.message.url})`,
            footer: `Logs - Reaction Remove • <t:${nowUnix}:F>`
        });
    });
};
