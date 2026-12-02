const { sendLog, formatLogDate } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const emojis = require('../../../data/emojis');

module.exports = (client, fetchAuditLog) => {
    client.on('threadCreate', async (thread) => {
        const entry = await fetchAuditLog(thread.guild, AuditLogEvent.ThreadCreate);
        await sendLog(client, thread.guild.id, "thread_created", {
            title: "🧵 Thread Created",
            description: `**Thread:** ${thread}\n**Parent:** ${thread.parent}${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Thread Create • ${formatLogDate()}`
        });
    });
    client.on('threadDelete', async (thread) => {
        const entry = await fetchAuditLog(thread.guild, AuditLogEvent.ThreadDelete);
        await sendLog(client, thread.guild.id, "thread_deleted", {
            title: `${emojis.ticketDelete} Thread Deleted`,
            description: `**Thread Name:** \`${thread.name}\`\n**Parent:** ${thread.parent}${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Thread Delete • ${formatLogDate()}`
        });
    });
    client.on('threadUpdate', async (oldT, newT) => {
        const entry = await fetchAuditLog(newT.guild, AuditLogEvent.ThreadUpdate);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();

        if (oldT.name !== newT.name) await sendLog(client, newT.guild.id, "thread_name_updated", { title: "📝 Thread Name Updated", description: `**Before:** \`${oldT.name}\`\n**After:** \`${newT.name}\`\n**By:** ${executor}`, footer: `Logs - Thread Update • ${dateFooter}` });
        if (oldT.archived !== newT.archived) {
            if (newT.archived) await sendLog(client, newT.guild.id, "thread_archived", { title: "📦 Thread Archived", description: `**Thread:** ${newT}\n**By:** ${executor}`, footer: `Logs - Thread Archive • ${dateFooter}` });
            else await sendLog(client, newT.guild.id, "thread_unarchived", { title: "📂 Thread Unarchived", description: `**Thread:** ${newT}\n**By:** ${executor}`, footer: `Logs - Thread Unarchive • ${dateFooter}` });
        }
        if (oldT.locked !== newT.locked) {
            if (newT.locked) await sendLog(client, newT.guild.id, "thread_locked", { title: `${emojis.ticketClose} Thread Locked`, description: `**Thread:** ${newT}\n**By:** ${executor}`, footer: `Logs - Thread Lock • ${dateFooter}` });
            else await sendLog(client, newT.guild.id, "thread_unlocked", { title: "🔓 Thread Unlocked", description: `**Thread:** ${newT}\n**By:** ${executor}`, footer: `Logs - Thread Unlock • ${dateFooter}` });
        }
        if (oldT.autoArchiveDuration !== newT.autoArchiveDuration) await sendLog(client, newT.guild.id, "thread_archive_duration_updated", { title: "⏱️ Archive Duration Updated", description: `**Thread:** ${newT}\n**New Duration:** ${newT.autoArchiveDuration}m\n**By:** ${executor}`, footer: `Logs - Thread Update • ${dateFooter}` });
        if (oldT.rateLimitPerUser !== newT.rateLimitPerUser) await sendLog(client, newT.guild.id, "thread_slowmode_updated", { title: `${emojis.loading} Thread Slowmode Updated`, description: `**Thread:** ${newT}\n**New Limit:** ${newT.rateLimitPerUser}s\n**By:** ${executor}`, footer: `Logs - Thread Update • ${dateFooter}` });
        if (oldT.invitable !== newT.invitable) await sendLog(client, newT.guild.id, "thread_invitable_updated", { title: `${emojis.ticketOpen} Thread Invitable Updated`, description: `**Thread:** ${newT}\n**Invitable:** ${newT.invitable ? 'Yes' : 'No'}\n**By:** ${executor}`, footer: `Logs - Thread Update • ${dateFooter}` });
    });
    client.on('threadMembersUpdate', async (added, removed, thread) => {
        const dateFooter = formatLogDate();
        if (added.size > 0) {
            added.forEach(async (member) => {
                await sendLog(client, thread.guild.id, "thread_member_added", { title: `${emojis.user} Member Added to Thread`, description: `**Member:** <@${member.id}>\n**Thread:** ${thread}`, footer: `Logs - Thread Member Add • ${dateFooter}` });
            });
        }
        if (removed.size > 0) {
            removed.forEach(async (member) => {
                await sendLog(client, thread.guild.id, "thread_member_removed", { title: `${emojis.user} Member Removed from Thread`, description: `**Member:** <@${member.id}>\n**Thread:** ${thread}`, footer: `Logs - Thread Member Remove • ${dateFooter}` });
            });
        }
    });

    client.on('guildScheduledEventCreate', async (event) => {
        const entry = await fetchAuditLog(event.guild, AuditLogEvent.GuildScheduledEventCreate);
        await sendLog(client, event.guild.id, "event_created", { title: `${emojis.age} Event Created`, description: `**Event:** ${event.name}${entry ? `\n**By:** ${entry.executor}` : ''}`, footer: `Logs - Event Create • ${formatLogDate()}` });
    });
    client.on('guildScheduledEventDelete', async (event) => {
        const entry = await fetchAuditLog(event.guild, AuditLogEvent.GuildScheduledEventDelete);
        await sendLog(client, event.guild.id, "event_deleted", { title: `${emojis.ticketDelete} Event Deleted`, description: `**Event:** ${event.name}${entry ? `\n**By:** ${entry.executor}` : ''}`, footer: `Logs - Event Delete • ${formatLogDate()}` });
    });
    client.on('guildScheduledEventUpdate', async (oldE, newE) => {
        const entry = await fetchAuditLog(newE.guild, AuditLogEvent.GuildScheduledEventUpdate);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();
        if (oldE.name !== newE.name) await sendLog(client, newE.guild.id, "event_name_updated", { title: "📝 Event Name Updated", description: `**Before:** ${oldE.name}\n**After:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event Update • ${dateFooter}` });
        if (oldE.description !== newE.description) await sendLog(client, newE.guild.id, "event_description_updated", { title: "📝 Event Description Updated", description: `**Event:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event Update • ${dateFooter}` });
        if (oldE.status !== newE.status) {
            if (newE.status === 2) await sendLog(client, newE.guild.id, "event_started", { title: "🚀 Event Started", description: `**Event:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event Start • ${dateFooter}` });
            else if (newE.status === 3 || newE.status === 4) await sendLog(client, newE.guild.id, "event_ended", { title: "🏁 Event Ended/Canceled", description: `**Event:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event End • ${dateFooter}` });
        }
        if (oldE.entityMetadata?.location !== newE.entityMetadata?.location) await sendLog(client, newE.guild.id, "event_location_updated", { title: "📍 Event Location Updated", description: `**Event:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event Update • ${dateFooter}` });
        if (oldE.image !== newE.image) await sendLog(client, newE.guild.id, "event_cover_image_updated", { title: "🖼️ Event Cover Image Updated", description: `**Event:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event Update • ${dateFooter}` });
        if (oldE.entityType !== newE.entityType) await sendLog(client, newE.guild.id, "event_type_updated", { title: "⚙️ Event Type Updated", description: `**Event:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event Update • ${dateFooter}` });
        if (oldE.scheduledStartTimestamp !== newE.scheduledStartTimestamp || oldE.scheduledEndTimestamp !== newE.scheduledEndTimestamp) await sendLog(client, newE.guild.id, "event_time_updated", { title: "⏱️ Event Time Updated", description: `**Event:** ${newE.name}\n**By:** ${executor}`, footer: `Logs - Event Update • ${dateFooter}` });
    });
    client.on('guildScheduledEventUserAdd', async (event, user) => {
        await sendLog(client, event.guild.id, "event_rsvp_added", { title: `${emojis.success} Event RSVP Added`, description: `**Event:** ${event.name}\n**User:** ${user}`, footer: `Logs - Event RSVP • ${formatLogDate()}` });
    });
    client.on('guildScheduledEventUserRemove', async (event, user) => {
        await sendLog(client, event.guild.id, "event_rsvp_removed", { title: `${emojis.error} Event RSVP Removed`, description: `**Event:** ${event.name}\n**User:** ${user}`, footer: `Logs - Event RSVP • ${formatLogDate()}` });
    });

    client.on('webhookUpdate', async (channel) => {
        const entry = await fetchAuditLog(channel.guild, AuditLogEvent.WebhookCreate) || await fetchAuditLog(channel.guild, AuditLogEvent.WebhookUpdate) || await fetchAuditLog(channel.guild, AuditLogEvent.WebhookDelete);
        if (!entry) return;
        const dateFooter = formatLogDate();
        if (entry.action === AuditLogEvent.WebhookCreate) {
            await sendLog(client, channel.guild.id, "webhook_created", { title: `${emojis.link} Webhook Created`, description: `**Webhook:** ${entry.target?.name}\n**Channel:** ${channel}\n**By:** ${entry.executor}`, footer: `Logs - Webhook Create • ${dateFooter}` });
        }
        else if (entry.action === AuditLogEvent.WebhookDelete) {
            await sendLog(client, channel.guild.id, "webhook_deleted", { title: `${emojis.ticketDelete} Webhook Deleted`, description: `**Webhook:** ${entry.target?.name}\n**Channel:** ${channel}\n**By:** ${entry.executor}`, footer: `Logs - Webhook Delete • ${dateFooter}` });
        }
        else if (entry.action === AuditLogEvent.WebhookUpdate) {
            if (entry.changes.find(c => c.key === 'name')) {
                await sendLog(client, channel.guild.id, "webhook_name_updated", { title: "📝 Webhook Name Updated", description: `**Webhook:** ${entry.target?.name}\n**Channel:** ${channel}\n**By:** ${entry.executor}`, footer: `Logs - Webhook Update • ${dateFooter}` });
            }
            if (entry.changes.find(c => c.key === 'avatar_hash')) {
                await sendLog(client, channel.guild.id, "webhook_avatar_updated", { title: "🖼️ Webhook Avatar Updated", description: `**Webhook:** ${entry.target?.name}\n**Channel:** ${channel}\n**By:** ${entry.executor}`, footer: `Logs - Webhook Update • ${dateFooter}` });
            }
            if (entry.changes.find(c => c.key === 'channel_id')) {
                await sendLog(client, channel.guild.id, "webhook_channel_updated", { title: "🔀 Webhook Channel Updated", description: `**Webhook:** ${entry.target?.name}\n**Moved to:** ${channel}\n**By:** ${entry.executor}`, footer: `Logs - Webhook Update • ${dateFooter}` });
            }
        }
    });

    client.on('guildIntegrationsUpdate', async (guild) => {
        const entry = await fetchAuditLog(guild, AuditLogEvent.IntegrationCreate) 
            || await fetchAuditLog(guild, AuditLogEvent.IntegrationUpdate) 
            || await fetchAuditLog(guild, AuditLogEvent.IntegrationDelete);
            
        if (!entry) return;

        const executor = entry.executor || 'Unknown';
        const integrationName = entry.target?.name || 'Unknown Integration';
        const dateFooter = formatLogDate();

        if (entry.action === AuditLogEvent.IntegrationCreate) {
            await sendLog(client, guild.id, "integration_added", { title: "🔌 Integration Added", description: `**Integration:** ${integrationName}\n**By:** ${executor}`, footer: `Logs - Integration Add • ${dateFooter}` });
        } 
        else if (entry.action === AuditLogEvent.IntegrationDelete) {
            await sendLog(client, guild.id, "integration_removed", { title: `${emojis.ticketDelete} Integration Removed`, description: `**Integration:** ${integrationName}\n**By:** ${executor}`, footer: `Logs - Integration Remove • ${dateFooter}` });
        } 
        else if (entry.action === AuditLogEvent.IntegrationUpdate) {
            if (entry.changes.find(c => c.key === 'name')) {
                await sendLog(client, guild.id, "integration_name_updated", { title: "📝 Integration Name Updated", description: `**Integration:** ${integrationName}\n**By:** ${executor}`, footer: `Logs - Integration Update • ${dateFooter}` });
            }
            if (entry.changes.find(c => c.key === 'enable_emoticons')) {
                await sendLog(client, guild.id, "integration_emoticons_updated", { title: "😃 Integration Emoticons Updated", description: `**Integration:** ${integrationName}\n**By:** ${executor}`, footer: `Logs - Integration Update • ${dateFooter}` });
            }
            if (entry.changes.find(c => c.key === 'expire_behavior')) {
                await sendLog(client, guild.id, "integration_expire_behavior_updated", { title: "⚙️ Integration Expire Behavior Updated", description: `**Integration:** ${integrationName}\n**By:** ${executor}`, footer: `Logs - Integration Update • ${dateFooter}` });
            }
            if (entry.changes.find(c => c.key === 'expire_grace_period')) {
                await sendLog(client, guild.id, "integration_grace_period_updated", { title: "⏱️ Integration Grace Period Updated", description: `**Integration:** ${integrationName}\n**By:** ${executor}`, footer: `Logs - Integration Update • ${dateFooter}` });
            }
        }
    });

    client.on('autoModerationRuleCreate', async (rule) => {
        const entry = await fetchAuditLog(rule.guild, AuditLogEvent.AutoModerationRuleCreate);
        await sendLog(client, rule.guild.id, "automod_rule_created", { title: "🤖 AutoMod Rule Created", description: `**Rule:** ${rule.name}\n**By:** ${entry?.executor || 'Unknown'}`, footer: `Logs - AutoMod Create • ${formatLogDate()}` });
    });
    client.on('autoModerationRuleDelete', async (rule) => {
        const entry = await fetchAuditLog(rule.guild, AuditLogEvent.AutoModerationRuleDelete);
        await sendLog(client, rule.guild.id, "automod_rule_deleted", { title: `${emojis.ticketDelete} AutoMod Rule Deleted`, description: `**Rule:** ${rule.name}\n**By:** ${entry?.executor || 'Unknown'}`, footer: `Logs - AutoMod Delete • ${formatLogDate()}` });
    });
    client.on('autoModerationRuleUpdate', async (oldRule, newRule) => {
        const entry = await fetchAuditLog(newRule.guild, AuditLogEvent.AutoModerationRuleUpdate);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();
        if (oldRule.name !== newRule.name) await sendLog(client, newRule.guild.id, "automod_rule_name_updated", { title: "📝 AutoMod Rule Name Updated", description: `**Before:** ${oldRule.name}\n**After:** ${newRule.name}\n**By:** ${executor}`, footer: `Logs - AutoMod Update • ${dateFooter}` });
        if (oldRule.enabled !== newRule.enabled) await sendLog(client, newRule.guild.id, "automod_rule_enabled_updated", { title: "⚙️ AutoMod Rule Enabled Updated", description: `**Rule:** ${newRule.name}\n**Enabled:** ${newRule.enabled ? 'Yes' : 'No'}\n**By:** ${executor}`, footer: `Logs - AutoMod Update • ${dateFooter}` });
    });
    client.on('autoModerationActionExecution', async (action) => {
        await sendLog(client, action.guild.id, "automod_action_triggered", {
            title: "🚨 AutoMod Action Triggered", description: `**Rule:** ${action.ruleName}\n**Action:** ${action.action.type}\n**User:** <@${action.userId}>\n**Channel:** <#${action.channelId}>`, footer: `Logs - AutoMod Action • ${formatLogDate()}`
        });
    });

    client.on('stageInstanceCreate', async (stage) => {
        const entry = await fetchAuditLog(stage.guild, AuditLogEvent.StageInstanceCreate);
        await sendLog(client, stage.guild.id, "stage_started", { title: "🎙️ Stage Started", description: `**Topic:** ${stage.topic}\n**Channel:** ${stage.channel}\n**By:** ${entry?.executor || 'Unknown'}`, footer: `Logs - Stage Start • ${formatLogDate()}` });
    });
    client.on('stageInstanceDelete', async (stage) => {
        const entry = await fetchAuditLog(stage.guild, AuditLogEvent.StageInstanceDelete);
        await sendLog(client, stage.guild.id, "stage_ended", { title: "🎙️ Stage Ended", description: `**Topic:** ${stage.topic}\n**Channel:** ${stage.channel}\n**By:** ${entry?.executor || 'Unknown'}`, footer: `Logs - Stage End • ${formatLogDate()}` });
    });
    client.on('stageInstanceUpdate', async (oldStage, newStage) => {
        const entry = await fetchAuditLog(newStage.guild, AuditLogEvent.StageInstanceUpdate);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();
        if (oldStage.topic !== newStage.topic) await sendLog(client, newStage.guild.id, "stage_topic_updated", { title: "💬 Stage Topic Updated", description: `**Before:** ${oldStage.topic}\n**After:** ${newStage.topic}\n**By:** ${executor}`, footer: `Logs - Stage Update • ${dateFooter}` });
        if (oldStage.discoverableDisabled !== newStage.discoverableDisabled) await sendLog(client, newStage.guild.id, "stage_discoverable_updated", { title: "🌐 Stage Discoverable Updated", description: `**Stage:** ${newStage.topic}\n**Discoverable:** ${newStage.discoverableDisabled ? 'No' : 'Yes'}\n**By:** ${executor}`, footer: `Logs - Stage Update • ${dateFooter}` });
    });

    client.on('raw', async (packet) => {
        if (!packet?.d?.guild_id) return;
        const guild = client.guilds.cache.get(packet.d.guild_id);
        if (!guild) return;

        if (packet.t === 'GUILD_SOUNDBOARD_SOUND_CREATE') {
            const entry = await fetchAuditLog(guild, AuditLogEvent.SoundboardSoundCreate || 130).catch(() => null);
            await sendLog(client, guild.id, "soundboard_sound_created", {
                title: "🔊 Soundboard Sound Created",
                description: `**Sound:** \`${packet.d.name || 'Unknown'}\` (\`${packet.d.sound_id}\`)\n**Volume:** \`${packet.d.volume ?? 1}\`\n**By:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Soundboard Create • ${formatLogDate()}`
            });
        } else if (packet.t === 'GUILD_SOUNDBOARD_SOUND_UPDATE') {
            const entry = await fetchAuditLog(guild, AuditLogEvent.SoundboardSoundUpdate || 131).catch(() => null);
            await sendLog(client, guild.id, "soundboard_sound_updated", {
                title: "🔊 Soundboard Sound Updated",
                description: `**Sound:** \`${packet.d.name || 'Unknown'}\` (\`${packet.d.sound_id}\`)\n**Volume:** \`${packet.d.volume ?? 1}\`\n**By:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Soundboard Update • ${formatLogDate()}`
            });
        } else if (packet.t === 'GUILD_SOUNDBOARD_SOUND_DELETE') {
            const entry = await fetchAuditLog(guild, AuditLogEvent.SoundboardSoundDelete || 132).catch(() => null);
            await sendLog(client, guild.id, "soundboard_sound_deleted", {
                title: `${emojis.ticketDelete} Soundboard Sound Deleted`,
                description: `**Sound ID:** \`${packet.d.sound_id}\`\n**By:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Soundboard Delete • ${formatLogDate()}`
            });
        }
    });

    client.on('messagePollVoteAdd', async (pollAnswer, userId) => {
        const msg = pollAnswer?.poll?.message;
        if (!msg?.guild) return;
        await sendLog(client, msg.guild.id, "poll_vote_added", {
            title: "🗳️ Poll Vote Added",
            description: `**User:** <@${userId}> (${userId})\n**Channel:** ${msg.channel}\n**Choice:** \`${pollAnswer.text || pollAnswer.id}\`\n**Message:** [Jump to Poll](${msg.url})`,
            footer: `Logs - Poll Vote Add • ${formatLogDate()}`
        });
    });

    client.on('messagePollVoteRemove', async (pollAnswer, userId) => {
        const msg = pollAnswer?.poll?.message;
        if (!msg?.guild) return;
        await sendLog(client, msg.guild.id, "poll_vote_removed", {
            title: "🗳️ Poll Vote Removed",
            description: `**User:** <@${userId}> (${userId})\n**Channel:** ${msg.channel}\n**Choice:** \`${pollAnswer.text || pollAnswer.id}\`\n**Message:** [Jump to Poll](${msg.url})`,
            footer: `Logs - Poll Vote Remove • ${formatLogDate()}`
        });
    });

    client.on('guildAuditLogEntryCreate', async (entry, guild) => {
        if (!guild || entry?.action !== AuditLogEvent.MemberPrune) return;
        const days = entry.extra?.days ?? 'Unknown';
        const removed = entry.extra?.removed ?? 'Unknown';
        await sendLog(client, guild.id, "members_pruned", {
            title: "🧹 Members Pruned",
            description: `**By:** ${entry.executor || 'Unknown'}\n**Inactive Days:** \`${days}\`\n**Members Removed:** \`${removed}\``,
            footer: `Logs - Member Prune • ${formatLogDate()}`
        });
    });
};
