const { sendLog } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const ModAction = require("../../../models/moderation/ModAction");
const emojis = require('../../../data/emojis');

module.exports = (client, fetchAuditLog) => {
    client.on('guildMemberAdd', async (member) => {
        const user = member.user;
        const nowUnix = Math.floor(Date.now() / 1000);
        const createdUnix = Math.floor(user.createdTimestamp / 1000);

        if (user.bot) {
            await sendLog(client, member.guild.id, "bot_joined", {
                title: "🤖 Bot added to the server",
                thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
                description: `**Bot:** ${user} (${user.id})`,
                fields: [{ name: 'Bot Information', value: `**Username:** @${user.username}\n**Created At:** <t:${createdUnix}:F>\n**Member Count:** ${member.guild.memberCount?.toLocaleString('en-US') || member.guild.memberCount}` }],
                footer: `Logs - Bot Add • <t:${nowUnix}:F>`
            });
            return;
        }

        await sendLog(client, member.guild.id, "member_joined", {
            title: `${emojis.ticketClaim} A new member joined the server`,
            thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
            description: `**User:** ${member} (${member.id})`,
            fields: [
                {
                    name: `${emojis.age} Join Details`,
                    value: `**Joined Since:** <t:${nowUnix}:R>\n**Created At:** <t:${createdUnix}:R>`,
                    inline: false
                },
                {
                    name: `${emojis.user} User Information`,
                    value: `**Username:** @${user.username}\n**Display Name:** ${user.globalName || user.username}\n**User ID:** \`${user.id}\`\n**Account Created:** <t:${createdUnix}:F>\n**Member Count:** ${member.guild.memberCount?.toLocaleString('en-US') || member.guild.memberCount}`,
                    inline: false
                }
            ],
            footer: `Logs - Guild Member Add • <t:${nowUnix}:F>`
        });
    });

    client.on('guildMemberRemove', async (member) => {
        const user = member.user;
        const nowUnix = Math.floor(Date.now() / 1000);
        const createdUnix = Math.floor(user.createdTimestamp / 1000);
        const joinedUnix = member.joinedTimestamp ? Math.floor(member.joinedTimestamp / 1000) : null;

        if (user.bot) {
            await sendLog(client, member.guild.id, "bot_left", {
                title: "🤖 Bot removed from the server",
                thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
                description: `**Bot:** ${user} (${user.id})`,
                fields: [{ name: 'Bot Information', value: `**Username:** @${user.username}\n**Bot ID:** \`${user.id}\`\n**Member Count:** ${member.guild.memberCount?.toLocaleString('en-US') || member.guild.memberCount}` }],
                footer: `Logs - Bot Remove • <t:${nowUnix}:F>`
            });
            return;
        }

        const entry = await fetchAuditLog(member.guild, AuditLogEvent.MemberKick, 1000);
        if (entry && entry.target?.id === member.id) {
            ModAction.create({
                guildId: member.guild.id,
                targetId: member.id,
                targetTag: user.tag || user.username,
                action: 'kick',
                executorId: entry.executor?.id || null,
                executorTag: entry.executor?.tag || entry.executor?.username || null,
                reason: entry.reason || 'No reason specified',
                auditId: entry.id || null,
                timestamp: new Date()
            }).catch(() => {});

            await sendLog(client, member.guild.id, "member_kicked", {
                title: "👞 Member kicked from the server",
                thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
                description: `**User:** ${user} (${user.id})`,
                fields: [
                    {
                        name: '👞 Kick Details',
                        value: `**Mod:** ${entry.executor}\n**Reason:** ${entry.reason || 'No reason specified'}`,
                        inline: false
                    },
                    {
                        name: `${emojis.user} User Information`,
                        value: `**Username:** @${user.username}\n**Display Name:** ${user.globalName || user.username}\n**User ID:** \`${user.id}\`\n**Account Created:** <t:${createdUnix}:F>`,
                        inline: false
                    }
                ],
                footer: `Logs - Guild Member Kick • <t:${nowUnix}:F>`
            });
            return;
        }

        const roles = member.roles?.cache.filter(r => r.id !== member.guild.id);
        const fields = [
            {
                name: `${emojis.age} Member Details`,
                value: `**Joined Since:** ${joinedUnix ? `<t:${joinedUnix}:R>` : 'unknown'}\n**Created At:** <t:${createdUnix}:R>`,
                inline: false
            }
        ];

        if (roles && roles.size > 0) {
            fields.push({
                name: `🎭 Roles (${roles.size})`,
                value: roles.map(r => `<@&${r.id}>`).join(', '),
                inline: false
            });
        }

        fields.push({
            name: `${emojis.user} Member Information`,
            value: `**Username:** @${user.username}\n**Display Name:** ${user.globalName || user.username}\n**User ID:** \`${user.id}\`\n**Account Created:** <t:${createdUnix}:F>\n**Member Count:** ${member.guild.memberCount?.toLocaleString('en-US') || member.guild.memberCount}`,
            inline: false
        });

        await sendLog(client, member.guild.id, "member_left", {
            title: `${emojis.ticketClaim} Member left the server`,
            thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
            description: `**User:** ${user} (${user.id})`,
            fields: fields,
            footer: `Logs - Guild Member Remove • <t:${nowUnix}:F>`
        });
    });

    client.on('guildBanAdd', async (ban) => {
        const entry = await fetchAuditLog(ban.guild, AuditLogEvent.MemberBanAdd, 1000);
        const user = ban.user;
        const nowUnix = Math.floor(Date.now() / 1000);
        const createdUnix = Math.floor(user.createdTimestamp / 1000);

        ModAction.create({
            guildId: ban.guild.id,
            targetId: user.id,
            targetTag: user.tag || user.username,
            action: 'ban',
            executorId: entry?.executor?.id || null,
            executorTag: entry?.executor?.tag || entry?.executor?.username || null,
            reason: entry?.reason || ban.reason || null,
            auditId: entry?.id || null,
            timestamp: new Date()
        }).catch(() => {});

        await sendLog(client, ban.guild.id, "member_banned", {
            title: "🔨 Member banned from the server",
            thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
            description: `**User:** ${user} (${user.id})`,
            fields: [
                {
                    name: '🔨 Ban Details',
                    value: `**Mod:** ${entry?.executor || 'Unknown'}\n**Reason:** ${entry?.reason || 'No reason specified'}`,
                    inline: false
                },
                {
                    name: `${emojis.user} User Information`,
                    value: `**Username:** @${user.username}\n**Display Name:** ${user.globalName || user.username}\n**User ID:** \`${user.id}\`\n**Account Created:** <t:${createdUnix}:F>`,
                    inline: false
                }
            ],
            footer: `Logs - Guild Ban Add • <t:${nowUnix}:F>`
        });
    });

    client.on('guildBanRemove', async (ban) => {
        const entry = await fetchAuditLog(ban.guild, AuditLogEvent.MemberBanRemove, 1000);
        const user = ban.user;
        const nowUnix = Math.floor(Date.now() / 1000);
        const createdUnix = Math.floor(user.createdTimestamp / 1000);

        ModAction.create({
            guildId: ban.guild.id,
            targetId: user.id,
            targetTag: user.tag || user.username,
            action: 'unban',
            executorId: entry?.executor?.id || null,
            executorTag: entry?.executor?.tag || entry?.executor?.username || null,
            reason: entry?.reason || null,
            auditId: entry?.id || null,
            timestamp: new Date()
        }).catch(() => {});

        await sendLog(client, ban.guild.id, "member_unbanned", {
            title: `${emojis.success} Member unbanned from the server`,
            thumbnail: user.displayAvatarURL({ extension: 'png', size: 256 }),
            description: `**User:** ${user} (${user.id})`,
            fields: [
                {
                    name: '🔓 Unban Details',
                    value: `**Mod:** ${entry?.executor || 'Unknown'}`,
                    inline: false
                },
                {
                    name: `${emojis.user} User Information`,
                    value: `**Username:** @${user.username}\n**Display Name:** ${user.globalName || user.username}\n**User ID:** \`${user.id}\`\n**Account Created:** <t:${createdUnix}:F>`,
                    inline: false
                }
            ],
            footer: `Logs - Guild Ban Remove • <t:${nowUnix}:F>`
        });
    });

    client.on('guildMemberUpdate', async (oldM, newM) => {
        const user = newM.user;
        const avatarUrl = user.displayAvatarURL({ extension: 'png', size: 256 });
        const nowUnix = Math.floor(Date.now() / 1000);
        const joinedUnix = newM.joinedTimestamp ? Math.floor(newM.joinedTimestamp / 1000) : null;

        const resolveRoleUpdateAudit = async (auditType) => {
            const entry = await fetchAuditLog(newM.guild, auditType, 1000).catch(() => null);
            const matched = entry && (entry.targetId === newM.id || entry.target?.id === newM.id) ? entry : null;
            const executor = matched?.executor || null;
            const executorDisplay = executor ? `${executor} (\`${executor.id}\`)` : 'Unknown';
            const reasonDisplay = matched?.reason || 'No reason provided';
            return { entry: matched, executor, executorDisplay, reasonDisplay };
        };

        if (oldM.roles.cache.size < newM.roles.cache.size) {
            const addedRoles = newM.roles.cache.filter(r => !oldM.roles.cache.has(r.id));
            if (addedRoles.size > 0) {
                const { entry, executor, executorDisplay, reasonDisplay } = await resolveRoleUpdateAudit(AuditLogEvent.MemberRoleUpdate);
                ModAction.create({
                    guildId: newM.guild.id,
                    targetId: newM.id,
                    targetTag: user.tag || user.username,
                    action: 'role_add',
                    executorId: executor?.id || null,
                    executorTag: executor?.tag || executor?.username || null,
                    details: {
                        rolesAdded: addedRoles.map(r => `<@&${r.id}>`),
                        roles: addedRoles.map(r => r.name),
                        roleIds: addedRoles.map(r => r.id)
                    },
                    auditId: entry?.id || null,
                    timestamp: new Date()
                }).catch(() => {});

                await sendLog(client, newM.guild.id, "role_added_to_member", {
                    title: "🎭 Member received a role",
                    thumbnail: avatarUrl,
                    description: `**User:** ${newM} (${newM.id})\n**By:** ${executorDisplay}\n**Reason:** ${reasonDisplay}`,
                    fields: [
                        {
                            name: `${emojis.success} Added Roles`,
                            value: `**Added Roles:** ${addedRoles.map(r => `<@&${r.id}>`).join(', ')}`,
                            inline: false
                        }
                    ],
                    footer: `Logs - Member Role Added • <t:${nowUnix}:F>`
                });
            }
        }

        if (oldM.roles.cache.size > newM.roles.cache.size) {
            const removedRoles = oldM.roles.cache.filter(r => !newM.roles.cache.has(r.id));
            if (removedRoles.size > 0) {
                const { entry, executor, executorDisplay, reasonDisplay } = await resolveRoleUpdateAudit(AuditLogEvent.MemberRoleUpdate);
                ModAction.create({
                    guildId: newM.guild.id,
                    targetId: newM.id,
                    targetTag: user.tag || user.username,
                    action: 'role_remove',
                    executorId: executor?.id || null,
                    executorTag: executor?.tag || executor?.username || null,
                    details: {
                        rolesRemoved: removedRoles.map(r => `<@&${r.id}>`),
                        roles: removedRoles.map(r => r.name),
                        roleIds: removedRoles.map(r => r.id)
                    },
                    auditId: entry?.id || null,
                    timestamp: new Date()
                }).catch(() => {});

                await sendLog(client, newM.guild.id, "role_removed_from_member", {
                    title: "🎭 Member role was taken out",
                    thumbnail: avatarUrl,
                    description: `**User:** ${newM} (${newM.id})\n**By:** ${executorDisplay}\n**Reason:** ${reasonDisplay}`,
                    fields: [
                        {
                            name: `${emojis.error} Removed Roles`,
                            value: `**Removed Roles:** ${removedRoles.map(r => `<@&${r.id}>`).join(', ')}`,
                            inline: false
                        }
                    ],
                    footer: `Logs - Member Role Removed • <t:${nowUnix}:F>`
                });
            }
        }
        
        if (oldM.nickname !== newM.nickname) {
            const oldNick = oldM.nickname || 'None';
            const newNick = newM.nickname || 'None';
            const { executorDisplay, reasonDisplay } = await resolveRoleUpdateAudit(AuditLogEvent.MemberUpdate);

            await sendLog(client, newM.guild.id, "nickname_changed", {
                title: `${emojis.ticketRename} Member nickname has been modified`,
                thumbnail: avatarUrl,
                description: `**User:** ${newM} (${newM.id})\n**By:** ${executorDisplay}\n**Reason:** ${reasonDisplay}`,
                fields: [
                    {
                        name: `${emojis.ticketRename} Nickname Changed`,
                        value: `**Old Nickname:** \`${oldNick}\`\n**New Nickname:** \`${newNick}\``,
                        inline: false
                    },
                    {
                        name: `${emojis.stats} Member Information`,
                        value: `**Username:** @${user.username}\n**Display Name:** ${user.globalName || user.username}\n**User ID:** \`${user.id}\`\n**Joined Server:** ${joinedUnix ? `<t:${joinedUnix}:R>` : 'unknown'}`,
                        inline: false
                    }
                ],
                footer: `Logs - Member Nickname Updated • <t:${nowUnix}:F>`
            });
        }

        if (!oldM.isCommunicationDisabled() && newM.isCommunicationDisabled()) {
            const entry = await fetchAuditLog(newM.guild, AuditLogEvent.MemberUpdate, 1000);
            const untilUnix = Math.floor(newM.communicationDisabledUntilTimestamp / 1000);

            ModAction.create({
                guildId: newM.guild.id,
                targetId: newM.id,
                targetTag: user.tag || user.username,
                action: 'timeout',
                executorId: entry?.executor?.id || null,
                executorTag: entry?.executor?.tag || entry?.executor?.username || null,
                reason: entry?.reason || null,
                details: {
                    untilTimestamp: newM.communicationDisabledUntilTimestamp
                },
                auditId: entry?.id || null,
                timestamp: new Date()
            }).catch(() => {});

            await sendLog(client, newM.guild.id, "member_timed_out", {
                title: `${emojis.loading} Member Timed Out`,
                thumbnail: avatarUrl,
                description: `**User:** ${newM} (${newM.id})\n**Mod:** ${entry?.executor || 'Unknown'}\n**Until:** <t:${untilUnix}:R>`,
                footer: `Logs - Member Timed Out • <t:${nowUnix}:F>`
            });
        }
        if (oldM.isCommunicationDisabled() && !newM.isCommunicationDisabled()) {
            const entry = await fetchAuditLog(newM.guild, AuditLogEvent.MemberUpdate, 1000);

            ModAction.create({
                guildId: newM.guild.id,
                targetId: newM.id,
                targetTag: user.tag || user.username,
                action: 'untimeout',
                executorId: entry?.executor?.id || null,
                executorTag: entry?.executor?.tag || entry?.executor?.username || null,
                reason: entry?.reason || null,
                auditId: entry?.id || null,
                timestamp: new Date()
            }).catch(() => {});

            await sendLog(client, newM.guild.id, "member_timeout_removed", {
                title: "⌛ Timeout Removed",
                thumbnail: avatarUrl,
                description: `**User:** ${newM} (${newM.id})\n**Mod:** ${entry?.executor || 'Unknown'}`,
                footer: `Logs - Timeout Removed • <t:${nowUnix}:F>`
            });
        }

        if (!oldM.premiumSince && newM.premiumSince) {
            const boostUnix = Math.floor(newM.premiumSinceTimestamp / 1000);
            await sendLog(client, newM.guild.id, "member_boosted_server", {
                title: "🚀 Member Boosted Server",
                thumbnail: avatarUrl,
                description: `**User:** ${newM} (${newM.id})\n**Since:** <t:${boostUnix}:R>`,
                footer: `Logs - Server Boost • <t:${nowUnix}:F>`
            });
        }
        if (oldM.premiumSince && !newM.premiumSince) {
            await sendLog(client, newM.guild.id, "member_stopped_boosting", {
                title: "📉 Member Stopped Boosting",
                thumbnail: avatarUrl,
                description: `**User:** ${newM} (${newM.id})`,
                footer: `Logs - Server Unboost • <t:${nowUnix}:F>`
            });
        }
    });
};
