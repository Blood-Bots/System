const { ChannelType, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, EmbedBuilder, StringSelectMenuBuilder } = require("discord.js");
const TempVoiceConfig = require('../../../models/guild/TempVoiceConfig');
const TempChannel = require('../../../models/features/TempChannel');
const emojis = require('../../../data/emojis');
const logger = require('../../../utils/core/logger');

async function handleVoiceStateUpdate(oldState, newState) {
    const member = newState.member;
    if (!member) return;

    const guildId = newState.guild.id;
    const config = await TempVoiceConfig.findOne({ guildId });
    if (!config) return;

    if (!member.user.bot) {
        const generator = config.generators.find(g => g.channelId === newState.channelId);
        if (generator) {
            try {
                const category = newState.guild.channels.cache.get(generator.categoryId);
                
                const channelName = generator.nameTemplate.replace("{user}", member.displayName);
                const tempChannel = await newState.guild.channels.create({
                    name: channelName,
                    type: ChannelType.GuildVoice,
                    parent: category || null,
                    permissionOverwrites: [
                        {
                            id: newState.guild.id,
                            allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel],
                        },
                        {
                            id: member.id,
                            allow: [
                                PermissionFlagsBits.Connect, 
                                PermissionFlagsBits.Speak, 
                                PermissionFlagsBits.MuteMembers, 
                                PermissionFlagsBits.DeafenMembers,
                                PermissionFlagsBits.MoveMembers,
                                PermissionFlagsBits.ManageChannels
                            ],
                        }
                    ]
                });

                await TempChannel.create({
                    guildId,
                    channelId: tempChannel.id,
                    ownerId: member.id
                });

                await member.voice.setChannel(tempChannel);

            } catch (err) {
                logger.error("TEMPVOICE", "Failed to create channel", err);
            }
        }
    }

    if (oldState.channelId && oldState.channelId !== newState.channelId) {
        const activeTemp = await TempChannel.findOne({ channelId: oldState.channelId });
        if (activeTemp) {
            const channel = oldState.channel || await oldState.guild.channels.fetch(oldState.channelId).catch(() => null);
            
            if (channel && channel.members.size === 0) {
                try {
                    await channel.delete();
                    await TempChannel.deleteOne({ channelId: oldState.channelId });
                } catch (err) {
                    logger.error("TEMPVOICE", "Failed to delete channel", err);
                }
            } else if (!channel) {
                await TempChannel.deleteOne({ channelId: oldState.channelId });
            }
        }
    }
}

async function initializeTempVoice(client) {
    try {
        const activeTemps = await TempChannel.find();
        let cleaned = 0;

        for (const temp of activeTemps) {
            try {
                const channel = await client.channels.fetch(temp.channelId).catch(() => null);
                
                if (!channel) {
                    await TempChannel.deleteOne({ channelId: temp.channelId });
                    cleaned++;
                    continue;
                }

                if (channel.members.size === 0) {
                    await channel.delete().catch(() => {});
                    await TempChannel.deleteOne({ channelId: temp.channelId });
                    cleaned++;
                }
            } catch (err) {
                logger.error("TEMPVOICE", `Cleanup error for ${temp.channelId}`, err);
            }
        }
        
        if (cleaned > 0) {
            logger.success("TEMPVOICE", `Cleaned up ${cleaned} orphaned/empty channels.`);
        }
    } catch (err) {
        logger.error("TEMPVOICE", "Failed to initialize cleanup", err);
    }
}

module.exports = { handleVoiceStateUpdate, initializeTempVoice };