const { sendLog, formatLogDate } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const emojis = require('../../../data/emojis');

module.exports = (client, fetchAuditLog) => {
    client.on('channelCreate', async (channel) => {
        if (!channel.guild) return;
        const entry = await fetchAuditLog(channel.guild, AuditLogEvent.ChannelCreate);
        await sendLog(client, channel.guild.id, "channel_created", {
            title: "📁 Channel Created",
            description: `**Channel:** ${channel} (${channel.name})\n**Type:** ${channel.type}${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Channel Create • ${formatLogDate()}`
        });
    });

    client.on('channelDelete', async (channel) => {
        if (!channel.guild) return;
        const entry = await fetchAuditLog(channel.guild, AuditLogEvent.ChannelDelete);
        await sendLog(client, channel.guild.id, "channel_deleted", {
            title: `${emojis.ticketDelete} Channel Deleted`,
            description: `**Channel:** #${channel.name}\n**Type:** ${channel.type}${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Channel Delete • ${formatLogDate()}`
        });
    });

    client.on('channelUpdate', async (oldC, newC) => {
        if (!oldC.guild) return;
        const entry = await fetchAuditLog(newC.guild, AuditLogEvent.ChannelUpdate);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();

        if (oldC.name !== newC.name) await sendLog(client, newC.guild.id, "channel_name_changed", { title: "📝 Channel Name Changed", description: `**Channel:** ${newC}\n**Before:** ${oldC.name}\n**After:** ${newC.name}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.topic !== newC.topic) await sendLog(client, newC.guild.id, "channel_topic_changed", { title: "💬 Channel Topic Changed", description: `**Channel:** ${newC}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.nsfw !== newC.nsfw) await sendLog(client, newC.guild.id, "channel_nsfw_updated", { title: "🔞 Channel NSFW Updated", description: `**Channel:** ${newC}\n**NSFW:** ${newC.nsfw ? 'Yes' : 'No'}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.rateLimitPerUser !== newC.rateLimitPerUser) await sendLog(client, newC.guild.id, "slowmode_changed", { title: `${emojis.loading} Slowmode Changed`, description: `**Channel:** ${newC}\n**New Limit:** ${newC.rateLimitPerUser}s\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.bitrate !== newC.bitrate) await sendLog(client, newC.guild.id, "channel_bitrate_updated", { title: "🔊 Channel Bitrate Updated", description: `**Channel:** ${newC}\n**Before:** ${oldC.bitrate}\n**After:** ${newC.bitrate}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.parentId !== newC.parentId) await sendLog(client, newC.guild.id, "channel_category_updated", { title: "🗂️ Channel Category Updated", description: `**Channel:** ${newC}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.type !== newC.type) await sendLog(client, newC.guild.id, "channel_type_updated", { title: "⚙️ Channel Type Updated", description: `**Channel:** ${newC}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.defaultAutoArchiveDuration !== newC.defaultAutoArchiveDuration) await sendLog(client, newC.guild.id, "default_archive_duration_updated", { title: "📦 Default Archive Duration Updated", description: `**Channel:** ${newC}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.userLimit !== newC.userLimit) await sendLog(client, newC.guild.id, "user_limit_changed", { title: "👥 User Limit Changed", description: `**Channel:** ${newC}\n**Before:** ${oldC.userLimit || '0 (Unlimited)'}\n**After:** ${newC.userLimit || '0 (Unlimited)'}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.rtcRegion !== newC.rtcRegion) await sendLog(client, newC.guild.id, "voice_region_changed", { title: "🌐 Voice Region Changed", description: `**Channel:** ${newC}\n**Before:** ${oldC.rtcRegion || 'Automatic'}\n**After:** ${newC.rtcRegion || 'Automatic'}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });
        if (oldC.videoQualityMode !== newC.videoQualityMode) await sendLog(client, newC.guild.id, "video_quality_updated", { title: "📹 Video Quality Updated", description: `**Channel:** ${newC}\n**By:** ${executor}`, footer: `Logs - Channel Update • ${dateFooter}` });

        if (oldC.permissionOverwrites?.cache.size !== newC.permissionOverwrites?.cache.size || !oldC.permissionOverwrites?.cache.equals(newC.permissionOverwrites?.cache)) {
            const permEntry = await fetchAuditLog(newC.guild, AuditLogEvent.ChannelOverwriteUpdate, 1000) 
                              || await fetchAuditLog(newC.guild, AuditLogEvent.ChannelOverwriteCreate, 1000) 
                              || await fetchAuditLog(newC.guild, AuditLogEvent.ChannelOverwriteDelete, 1000);
            const permExecutor = permEntry?.executor || 'Unknown';
            const target = permEntry?.extra?.id ? (permEntry.extra.type === 0 ? `<@${permEntry.extra.id}>` : `<@&${permEntry.extra.id}>`) : 'Unknown Role/User';
            
            await sendLog(client, newC.guild.id, "channel_permissions_changed", { 
                title: `${emojis.ticketClose} Channel Permissions Changed`, 
                description: `**Channel:** ${newC}\n**Target:** ${target}\n**By:** ${permExecutor}`, 
                footer: `Logs - Channel Permissions • ${dateFooter}` 
            });
        }
    });
};
