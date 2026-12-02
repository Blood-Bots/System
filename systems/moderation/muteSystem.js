const { PermissionFlagsBits } = require("discord.js");
const configProvider = require('../core/configProvider');
const logger = require('../../utils/core/logger');

class MuteSystem {
    async initializeMutedRole(client) {
        try {
            const targetGuildId = process.env.GUILD_ID || configProvider.get("GUILD_ID");
            if (!targetGuildId) {
                logger.warn("MUTE", "GUILD_ID is not configured. Mute system initialization skipped.");
                return;
            }

            const guild = client.guilds.cache.get(targetGuildId) || await client.guilds.fetch(targetGuildId).catch(() => null);
            if (!guild) {
                logger.error("MUTE", `Target guild with ID ${targetGuildId} not found.`);
                return;
            }

            const currentMutedRoleIds = configProvider.getArray("TEXT_MUTED_ROLE_ID");
            let mutedRole = null;

            if (currentMutedRoleIds && currentMutedRoleIds.length > 0) {
                const roleId = currentMutedRoleIds[0];
                mutedRole = await guild.roles.fetch(roleId).catch(() => null);
            }

            if (!mutedRole) {
                await guild.roles.fetch().catch(() => {});
                const existingRole = guild.roles.cache.find(r => r.name.toLowerCase() === "muted" && !r.managed);
                if (existingRole) {
                    mutedRole = existingRole;
                    logger.info("MUTE", `Found existing unconfigured Muted role in server: ${mutedRole.name} (${mutedRole.id})`);
                }
            }

            if (!mutedRole) {
                logger.info("MUTE", "Muted role not found. Creating a new Muted role...");
                try {
                    mutedRole = await guild.roles.create({
                        name: "Muted",
                        color: "#808080",
                        permissions: [],
                        reason: `Auto-created Muted role by ${configProvider.get("SERVER_NAME_EN") || "Blood"} Bot`
                    });
                    logger.success("MUTE", `Successfully created a new Muted role: ${mutedRole.name} (${mutedRole.id})`);
                } catch (err) {
                    logger.error("MUTE", "Failed to create a new Muted role", err);
                    return;
                }
            }

            const currentIds = configProvider.getArray("TEXT_MUTED_ROLE_ID");
            if (!currentIds.includes(mutedRole.id)) {
                await configProvider.set("TEXT_MUTED_ROLE_ID", [mutedRole.id]);
                logger.success("MUTE", `Updated database setting TEXT_MUTED_ROLE_ID to: ${mutedRole.id}`);
            }

            await this.setupMutedRoleOverwrites(guild, mutedRole, true);

        } catch (err) {
            logger.error("MUTE", "Failed during Mute system initialization:", err);
        }
    }

    async setupMutedRoleOverwrites(guild, mutedRole, silent = false) {
        try {
            const channels = await guild.channels.fetch().catch(() => guild.channels.cache);
            let updatedCount = 0;
            let skippedCount = 0;

            for (const [channelId, channel] of channels) {
                if (!channel) continue;
                if (channel.isThread()) continue;

                try {
                    const updated = await this.applyMuteOverwritesToChannel(channel, mutedRole);
                    if (updated) {
                        updatedCount++;
                    } else {
                        skippedCount++;
                    }
                } catch (err) {
                    logger.error("MUTE", `Failed to apply overrides to channel ${channel.name || channelId}:`, err);
                }
            }

            if (updatedCount > 0 && !silent) {
                logger.success("MUTE", `Finished channel audit: Applied to ${updatedCount} channels, skipped/already correct on ${skippedCount} channels.`);
            }
        } catch (err) {
            logger.error("MUTE", "Failed to audit channels during Muted role setup", err);
        }
    }

    async applyMuteOverwritesToChannel(channel, mutedRole = null) {
        if (!channel.guild) return false;

        if (!mutedRole) {
            const currentMutedRoleIds = configProvider.getArray("TEXT_MUTED_ROLE_ID");
            if (!currentMutedRoleIds || currentMutedRoleIds.length === 0) return false;
            
            const roleId = currentMutedRoleIds[0];
            mutedRole = await channel.guild.roles.fetch(roleId).catch(() => null);
            if (!mutedRole) return false;
        }

        const me = channel.guild.members.me;
        if (!me) return false;

        const botPermissions = channel.permissionsFor(me);
        if (!botPermissions || !botPermissions.has(PermissionFlagsBits.ManageRoles)) {
            return false;
        }

        const overwrites = {
            [PermissionFlagsBits.SendMessages]: false,
            [PermissionFlagsBits.AddReactions]: false,
            [PermissionFlagsBits.CreatePublicThreads]: false,
            [PermissionFlagsBits.CreatePrivateThreads]: false,
            [PermissionFlagsBits.SendMessagesInThreads]: false,
        };

        if (channel.isVoiceBased()) {
            overwrites[PermissionFlagsBits.Speak] = false;
            if (channel.type === 13 || channel.type === "GuildStageVoice") {
                overwrites[PermissionFlagsBits.RequestToSpeak] = false;
            }
        }

        const existing = channel.permissionOverwrites.cache.get(mutedRole.id);
        if (existing) {
            let needsUpdate = false;
            for (const [perm, val] of Object.entries(overwrites)) {
                const denied = existing.deny.has(BigInt(perm));
                if (denied !== !val) {
                    needsUpdate = true;
                    break;
                }
            }
            if (!needsUpdate) return false;
        }

        try {
            await channel.permissionOverwrites.edit(mutedRole.id, overwrites, {
                reason: `${configProvider.get("SERVER_NAME_EN") || "Blood"} Mute System Automated Setup`
            });
            return true;
        } catch (err) {
            if (err?.code === 10003) return false;
            throw err;
        }
    }
}

module.exports = new MuteSystem();
