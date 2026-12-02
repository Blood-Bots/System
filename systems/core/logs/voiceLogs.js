const { sendLog, formatLogDate } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const emojis = require('../../../data/emojis');

module.exports = (client, fetchAuditLog) => {
    client.on('voiceStateUpdate', async (oldState, newState) => {
        if (!oldState.guild && !newState.guild) return;
        const guild = newState.guild || oldState.guild;
        const member = newState.member || oldState.member;
        if (!member) return;

        const avatarUrl = member.user.displayAvatarURL({ dynamic: true });
        const dateFooter = formatLogDate();

        if (!oldState.channelId && newState.channelId) {
            await sendLog(client, guild.id, "voice_channel_joined", {
                title: "🔊 Voice Channel Joined",
                thumbnail: avatarUrl,
                description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`,
                footer: `Logs - Voice Channel Join • ${dateFooter}`
            });
        }
        else if (oldState.channelId && !newState.channelId) {
            const entry = await fetchAuditLog(guild, AuditLogEvent.MemberDisconnect);
            const executor = entry?.target?.id === member.id ? entry.executor : null;
            if (executor) {
                await sendLog(client, guild.id, "voice_channel_disconnect", {
                    title: "🔇 Disconnected by Mod",
                    thumbnail: avatarUrl,
                    description: `**User:** ${member} (${member.id})\n**Channel:** ${oldState.channel}\n**Mod:** ${executor}`,
                    footer: `Logs - Voice Disconnect • ${dateFooter}`
                });
            } else {
                await sendLog(client, guild.id, "voice_channel_left", {
                    title: "🚪 Voice Channel Left",
                    thumbnail: avatarUrl,
                    description: `**User:** ${member} (${member.id})\n**Channel:** ${oldState.channel}`,
                    footer: `Logs - Voice Channel Leave • ${dateFooter}`
                });
            }
        }
        else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
            const entry = await fetchAuditLog(guild, AuditLogEvent.MemberMove);
            const executor = entry?.target?.id === member.id ? entry.executor : null;
            if (executor && executor.id !== member.id) {
                await sendLog(client, guild.id, "voice_channel_drag", {
                    title: "🔀 Member Dragged",
                    thumbnail: avatarUrl,
                    description: `**User:** ${member} (${member.id})\n**From:** ${oldState.channel}\n**To:** ${newState.channel}\n**Mod:** ${executor}`,
                    footer: `Logs - Voice Channel Drag • ${dateFooter}`
                });
            } else {
                await sendLog(client, guild.id, "voice_channel_switched", {
                    title: `${emojis.ticketUnclaim} Voice Channel Switched`,
                    thumbnail: avatarUrl,
                    description: `**User:** ${member} (${member.id})\n**From:** ${oldState.channel}\n**To:** ${newState.channel}`,
                    footer: `Logs - Voice Channel Switch • ${dateFooter}`
                });
            }
        }

        if (!oldState.serverMute && newState.serverMute) {
            const entry = await fetchAuditLog(guild, AuditLogEvent.MemberUpdate);
            await sendLog(client, guild.id, "member_server_muted", {
                title: "🎙️ Server Muted",
                thumbnail: avatarUrl,
                description: `**User:** ${member} (${member.id})\n**Mod:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Server Mute • ${dateFooter}`
            });
        }
        if (oldState.serverMute && !newState.serverMute) {
            const entry = await fetchAuditLog(guild, AuditLogEvent.MemberUpdate);
            await sendLog(client, guild.id, "member_server_unmuted", {
                title: "🎙️ Server Unmuted",
                thumbnail: avatarUrl,
                description: `**User:** ${member} (${member.id})\n**Mod:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Server Unmute • ${dateFooter}`
            });
        }

        if (!oldState.serverDeaf && newState.serverDeaf) {
            const entry = await fetchAuditLog(guild, AuditLogEvent.MemberUpdate);
            await sendLog(client, guild.id, "member_server_deafened", {
                title: "🎧 Server Deafened",
                thumbnail: avatarUrl,
                description: `**User:** ${member} (${member.id})\n**Mod:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Server Deafen • ${dateFooter}`
            });
        }
        if (oldState.serverDeaf && !newState.serverDeaf) {
            const entry = await fetchAuditLog(guild, AuditLogEvent.MemberUpdate);
            await sendLog(client, guild.id, "member_server_undeafened", {
                title: "🎧 Server Undeafened",
                thumbnail: avatarUrl,
                description: `**User:** ${member} (${member.id})\n**Mod:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Server Undeafen • ${dateFooter}`
            });
        }

        if (!oldState.selfMute && newState.selfMute) await sendLog(client, guild.id, "member_self_muted", { title: "🎙️ Self Muted", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})`, footer: `Logs - Self Mute • ${dateFooter}` });
        if (oldState.selfMute && !newState.selfMute) await sendLog(client, guild.id, "member_self_unmuted", { title: "🎙️ Self Unmuted", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})`, footer: `Logs - Self Unmute • ${dateFooter}` });

        if (!oldState.selfDeaf && newState.selfDeaf) await sendLog(client, guild.id, "member_self_deafened", { title: "🎧 Self Deafened", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})`, footer: `Logs - Self Deafen • ${dateFooter}` });
        if (oldState.selfDeaf && !newState.selfDeaf) await sendLog(client, guild.id, "member_self_undeafened", { title: "🎧 Self Undeafened", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})`, footer: `Logs - Self Undeafen • ${dateFooter}` });

        if (!oldState.streaming && newState.streaming) await sendLog(client, guild.id, "stream_started", { title: "📺 Stream Started", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`, footer: `Logs - Stream Start • ${dateFooter}` });
        if (oldState.streaming && !newState.streaming) await sendLog(client, guild.id, "stream_stopped", { title: "📺 Stream Stopped", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`, footer: `Logs - Stream Stop • ${dateFooter}` });

        if (!oldState.selfVideo && newState.selfVideo) await sendLog(client, guild.id, "camera_started", { title: "📷 Camera Turned On", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`, footer: `Logs - Camera On • ${dateFooter}` });
        if (oldState.selfVideo && !newState.selfVideo) await sendLog(client, guild.id, "camera_stopped", { title: "📷 Camera Turned Off", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`, footer: `Logs - Camera Off • ${dateFooter}` });

        if (oldState.channel?.type === 13 || newState.channel?.type === 13) {
            if (oldState.suppress && !newState.suppress) {
                await sendLog(client, guild.id, "speaker_added_to_stage", { title: "📢 Speaker Added", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`, footer: `Logs - Stage Speaker Add • ${dateFooter}` });
            }
            if (!oldState.suppress && newState.suppress) {
                await sendLog(client, guild.id, "speaker_removed_from_stage", { title: "📢 Speaker Removed", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`, footer: `Logs - Stage Speaker Remove • ${dateFooter}` });
            }
            if (!oldState.requestToSpeakTimestamp && newState.requestToSpeakTimestamp) {
                await sendLog(client, guild.id, "request_to_speak", { title: "✋ Request to Speak", thumbnail: avatarUrl, description: `**User:** ${member} (${member.id})\n**Channel:** ${newState.channel}`, footer: `Logs - Stage Request • ${dateFooter}` });
            }
        }
    });

    client.on('raw', async (packet) => {
        if (packet?.t !== 'VOICE_CHANNEL_STATUS_UPDATE' || !packet.d?.guild_id) return;
        const guild = client.guilds.cache.get(packet.d.guild_id);
        if (!guild) return;
        const channel = guild.channels.cache.get(packet.d.id);
        const statusText = packet.d.status ? `\`${packet.d.status}\`` : '`Cleared`';
        const auditType = AuditLogEvent.VoiceChannelStatusUpdate || 192;
        const entry = await fetchAuditLog(guild, auditType).catch(() => null);
        await sendLog(client, guild.id, "voice_channel_status_updated", {
            title: "💬 Voice Channel Status Updated",
            description: `**Channel:** ${channel || `<#${packet.d.id}>`}\n**New Status:** ${statusText}\n**By:** ${entry?.executor || 'Unknown'}`,
            footer: `Logs - Voice Status • ${formatLogDate()}`
        });
    });
};
