const configProvider = require('../../systems/core/configProvider');
const { PermissionFlagsBits, ChannelType } = require("discord.js");
const logger = require('../core/logger');

async function syncPrisonRolePermissions(client, prisonRoleId) {
    if (!prisonRoleId) return;

    const guildId = configProvider.get("GUILD_ID");
    if (!guildId) {
        logger.error("PRISON", "Guild ID is not configured!");
        return;
    }

    try {
        const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
        if (!guild) {
            logger.error("PRISON", `Guild with ID ${guildId} not found!`);
            return;
        }

        if (!guild.roles.cache.has(prisonRoleId)) {
            logger.error("PRISON", `Prison role ${prisonRoleId} not found in guild!`);
            return;
        }

        const PRISON_CATEGORY_NAME = "ϟ・𝐏rison・الـسـجـن";
        const PRISON_CHANNEL_NAME = "ϟ・𝐏rison・الـسـجـن";

        logger.info("PRISON", `Starting prison sync for role ${prisonRoleId} in guild ${guild.name}...`);

        const allChannels = await guild.channels.fetch();

        let category = allChannels.find(c => c && c.type === ChannelType.GuildCategory && c.name === PRISON_CATEGORY_NAME);
        if (!category) {
            logger.info("PRISON", "Creating prison category...");
            category = await guild.channels.create({
                name: PRISON_CATEGORY_NAME,
                type: ChannelType.GuildCategory,
                permissionOverwrites: [
                    {
                        id: guild.id,
                        deny: [PermissionFlagsBits.ViewChannel],
                        type: 0
                    },
                    {
                        id: prisonRoleId,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
                        type: 0
                    }
                ]
            });
        } else {
            logger.info("PRISON", "Prison category found, updating overwrites...");
            await category.permissionOverwrites.edit(guild.id, { [PermissionFlagsBits.ViewChannel]: false }).catch(err => logger.error("PRISON", "Overwrite error for @everyone in category", err));
            await category.permissionOverwrites.edit(prisonRoleId, { [PermissionFlagsBits.ViewChannel]: true, [PermissionFlagsBits.SendMessages]: true }).catch(err => logger.error("PRISON", "Overwrite error for prison role in category", err));
        }

        let channel = allChannels.find(c => c && c.type === ChannelType.GuildText && c.name === PRISON_CHANNEL_NAME && c.parentId === category.id);
        if (!channel) {
            logger.info("PRISON", "Creating prison text channel...");
            channel = await guild.channels.create({
                name: PRISON_CHANNEL_NAME,
                type: ChannelType.GuildText,
                parent: category.id,
                permissionOverwrites: [
                    {
                        id: guild.id,
                        deny: [PermissionFlagsBits.ViewChannel],
                        type: 0
                    },
                    {
                        id: prisonRoleId,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
                        type: 0
                    }
                ]
            });
        } else {
            logger.info("PRISON", "Prison channel found, updating overwrites...");
            await channel.permissionOverwrites.edit(guild.id, { [PermissionFlagsBits.ViewChannel]: false }).catch(err => logger.error("PRISON", "Overwrite error for @everyone in channel", err));
            await channel.permissionOverwrites.edit(prisonRoleId, { [PermissionFlagsBits.ViewChannel]: true, [PermissionFlagsBits.SendMessages]: true }).catch(err => logger.error("PRISON", "Overwrite error for prison role in channel", err));
        }

        logger.info("PRISON", "Syncing other channels to hide them from the prison role...");
        
        const targetChannels = allChannels.filter(c => c && c.id !== category.id && c.id !== channel.id && c.id !== guild.id);

        let count = 0;
        for (const [id, chan] of targetChannels) {
            try {
                await chan.permissionOverwrites.edit(prisonRoleId, {
                    [PermissionFlagsBits.ViewChannel]: false,
                    [PermissionFlagsBits.SendMessages]: false
                });
                count++;
            } catch (err) {
            }
        }

        logger.success("PRISON", `Successfully hid ${count} channels/categories from prison role ${prisonRoleId}.`);
    } catch (err) {
        logger.error("PRISON", "Error during prison sync", err);
    }
}

module.exports = {
    syncPrisonRolePermissions
};
