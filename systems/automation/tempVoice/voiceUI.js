const { ChannelType, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, EmbedBuilder, StringSelectMenuBuilder } = require("discord.js");
const TempVoiceConfig = require('../../../models/guild/TempVoiceConfig');
const TempChannel = require('../../../models/features/TempChannel');
const emojis = require('../../../data/emojis');
const logger = require('../../../utils/core/logger');
const configProvider = require('../../core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

async function handleTempVoiceInteraction(interaction) {
    if (!interaction.guild) return false;
    
    if (!interaction.customId.startsWith("tv:")) return false;

    const lang = getBotLang(configProvider);
    const member = interaction.member;
    const voiceChannelId = member.voice.channelId;
    
    if (!voiceChannelId) {
        await interaction.reply({ content: `${emojis.error} ${t("system.tv_not_in_voice", lang)}`, flags: 64 });
        return true;
    }

    const tempChannel = await TempChannel.findOne({ channelId: voiceChannelId });
    if (!tempChannel) {
        await interaction.reply({ content: `${emojis.error} ${t("system.tv_not_temp", lang)}`, flags: 64 });
        return true;
    }

    if (tempChannel.ownerId !== member.id) {
        await interaction.reply({ content: `${emojis.error} ${t("system.tv_not_owner", lang)}`, flags: 64 });
        return true;
    }

    const action = interaction.customId.replace("tv:", "");
    const channel = interaction.guild.channels.cache.get(voiceChannelId);

    try {
        if (["rename", "limit", "block", "unblock"].includes(action)) {
        } else {
            if (!interaction.deferred && !interaction.replied) {
                await interaction.deferReply({ flags: 64 }).catch(() => {});
            }
        }

        switch (action) {
            case "rename":
                const modal = new ModalBuilder()
                    .setCustomId("tv_modal:rename")
                    .setTitle(t("system.tv_rename_title", lang))
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("name")
                                .setLabel(t("system.tv_rename_label", lang))
                                .setPlaceholder(t("system.tv_rename_placeholder", lang))
                                .setStyle(TextInputStyle.Short)
                                .setMaxLength(32)
                                .setRequired(true)
                        )
                    );
                await interaction.showModal(modal);
                break;

            case "limit":
                const limitModal = new ModalBuilder()
                    .setCustomId("tv_modal:limit")
                    .setTitle(t("system.tv_limit_title", lang))
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("count")
                                .setLabel(t("system.tv_limit_label", lang))
                                .setPlaceholder(t("system.tv_limit_placeholder", lang))
                                .setStyle(TextInputStyle.Short)
                                .setMaxLength(2)
                                .setRequired(true)
                        )
                    );
                await interaction.showModal(limitModal);
                break;

            case "lock":
                await channel.permissionOverwrites.edit(interaction.guild.id, { Connect: false });
                await interaction.editReply({ content: `${emojis.success} ${t("system.tv_locked", lang)}` });
                break;

            case "unlock":
                await channel.permissionOverwrites.edit(interaction.guild.id, { Connect: true });
                await interaction.editReply({ content: `${emojis.success} ${t("system.tv_unlocked", lang)}` });
                break;

            case "privacy":
                const isHidden = !channel.permissionsFor(interaction.guild.id).has(PermissionFlagsBits.ViewChannel);
                await channel.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: isHidden });
                await interaction.editReply({ content: `${emojis.success} ${t(isHidden ? "system.tv_shown" : "system.tv_hidden", lang)}` });
                break;

            case "kick":
                const membersToKick = channel.members.filter(m => m.id !== member.id && !m.user.bot);
                if (membersToKick.size === 0) return await interaction.editReply({ content: `${emojis.error} ${t("system.tv_no_others", lang)}` });
                
                const kickMenu = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId("tv_menu:kick")
                        .setPlaceholder(t("system.tv_kick_placeholder", lang))
                        .addOptions(membersToKick.map(m => ({ label: m.displayName, value: m.id, emoji: `${emojis.user}` })))
                );
                await interaction.editReply({ content: `${emojis.info} ${t("system.tv_kick_prompt", lang)}`, components: [kickMenu] });
                break;

            case "block":
                const blockModal = new ModalBuilder()
                    .setCustomId("tv_modal:block")
                    .setTitle(t("system.tv_block_title", lang))
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("userId")
                                .setLabel(t("system.tv_user_id_label", lang))
                                .setPlaceholder(t("system.tv_user_id_placeholder", lang))
                                .setStyle(TextInputStyle.Short)
                                .setRequired(true)
                        )
                    );
                await interaction.showModal(blockModal);
                break;

            case "unblock":
                const unblockModal = new ModalBuilder()
                    .setCustomId("tv_modal:unblock")
                    .setTitle(t("system.tv_unblock_title", lang))
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("userId")
                                .setLabel(t("system.tv_user_id_label", lang))
                                .setPlaceholder(t("system.tv_user_id_placeholder", lang))
                                .setStyle(TextInputStyle.Short)
                                .setRequired(true)
                        )
                    );
                await interaction.showModal(unblockModal);
                break;

            case "trust":
                await interaction.editReply({ content: `${emojis.info} ${t("system.tv_trust_info", lang)}` });
                const membersToTrust = interaction.guild.members.cache.filter(m => !m.user.bot && m.id !== member.id).first(25);
                const trustMenu = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId("tv_menu:trust")
                        .setPlaceholder(t("system.tv_trust_placeholder", lang))
                        .addOptions(membersToTrust.map(m => ({ label: m.displayName, value: m.id, emoji: `${emojis.user}` })))
                );
                await interaction.followUp({ content: t("system.tv_trust_prompt", lang), components: [trustMenu], flags: 64 });
                break;

            case "untrust":
                await interaction.editReply({ content: `${emojis.success} ${t("system.tv_untrusted", lang)}` });
                break;

            case "text":
                const voiceOverwrite = channel.permissionOverwrites.cache.get(interaction.guild.id);
                const isChatLocked = voiceOverwrite?.deny.has(PermissionFlagsBits.SendMessages);

                if (isChatLocked) {
                    await channel.permissionOverwrites.edit(interaction.guild.id, { SendMessages: true });
                    await interaction.editReply({ content: `${emojis.success} ${t("system.tv_chat_unlocked", lang)}` });
                } else {
                    await channel.permissionOverwrites.edit(interaction.guild.id, { SendMessages: false });
                    await interaction.editReply({ content: `${emojis.success} ${t("system.tv_chat_locked", lang)}` });
                }
                break;

            case "invite":
                const invite = await channel.createInvite({ maxAge: 3600, maxUses: 5 });
                await interaction.editReply({ content: `${emojis.success} ${t("system.tv_invite_created", lang, { url: invite.url })}` });
                break;

            case "delete":
                await interaction.editReply({ content: `${emojis.warning} ${t("system.tv_deleting", lang)}` });
                await channel.delete();
                await TempChannel.deleteOne({ channelId: voiceChannelId });
                break;
                
            default:
                await interaction.editReply({ content: `${emojis.info} ${t("system.tv_wip", lang)}` });
        }
    } catch (err) {
        logger.error("TEMPVOICE", "Interaction Error", err);
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ content: `${emojis.error} ${t("system.tv_action_err", lang)}` }).catch(() => {});
        } else {
            await interaction.reply({ content: `${emojis.error} ${t("system.tv_action_err", lang)}`, flags: 64 }).catch(() => {});
        }
    }

    return true;
}

async function handleTempVoiceModal(interaction) {
    if (!interaction.customId.startsWith("tv_modal:")) return false;

    const lang = getBotLang(configProvider);
    const action = interaction.customId.replace("tv_modal:", "");
    const member = interaction.member;
    const voiceChannelId = member.voice.channelId;
    if (!voiceChannelId) return true;

    const channel = interaction.guild.channels.cache.get(voiceChannelId);
    if (!channel) return true;

    try {
        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferReply({ flags: 64 }).catch(() => {});
        }

        if (action === "rename") {
            const newName = interaction.fields.getTextInputValue("name");
            await channel.setName(newName);
            await interaction.editReply({ content: `${emojis.success} ${t("system.tv_renamed", lang, { name: newName })}` });
        } else if (action === "limit") {
            const count = parseInt(interaction.fields.getTextInputValue("count"));
            if (isNaN(count) || count < 0 || count > 99) return await interaction.editReply({ content: `${emojis.error} ${t("system.tv_limit_invalid", lang)}` });
            await channel.setUserLimit(count);
            await interaction.editReply({ content: `${emojis.success} ${t("system.tv_limit_set", lang, { limit: count || t("system.tv_unlimited", lang) })}` });
        } else if (action === "block") {
            const userId = interaction.fields.getTextInputValue("userId");
            await channel.permissionOverwrites.edit(userId, { Connect: false });
            await interaction.editReply({ content: `${emojis.success} ${t("system.tv_blocked", lang)}` });
        } else if (action === "unblock") {
            const userId = interaction.fields.getTextInputValue("userId");
            await channel.permissionOverwrites.delete(userId);
            await interaction.editReply({ content: `${emojis.success} ${t("system.tv_unblocked", lang)}` });
        }
    } catch (err) {
        logger.error("TEMPVOICE", "Modal Error", err);
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ content: `${emojis.error} ${t("system.tv_req_failed", lang, { error: err.message })}` }).catch(() => {});
        } else {
            await interaction.reply({ content: `${emojis.error} ${t("system.tv_req_failed", lang, { error: err.message })}`, flags: 64 }).catch(() => {});
        }
    }
    return true;
}

async function handleTempVoiceMenu(interaction) {
    if (!interaction.isStringSelectMenu()) return false;
    if (!interaction.customId.startsWith("tv_menu:")) return false;

    const lang = getBotLang(configProvider);
    const action = interaction.customId.replace("tv_menu:", "");
    const member = interaction.member;
    const voiceChannelId = member.voice.channelId;
    if (!voiceChannelId) return true;

    const channel = interaction.guild.channels.cache.get(voiceChannelId);
    const targetUserId = interaction.values[0];

    try {
        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferUpdate().catch(() => {});
        }
        if (action === "kick") {
            const targetMember = interaction.guild.members.cache.get(targetUserId);
            if (targetMember && targetMember.voice.channelId === voiceChannelId) {
                await targetMember.voice.setChannel(null);
                await interaction.editReply({ content: `${emojis.success} ${t("system.tv_kicked", lang, { name: targetMember.displayName })}`, components: [] });
            }
        } else if (action === "trust") {
            await channel.permissionOverwrites.edit(targetUserId, { Connect: true });
            await interaction.editReply({ content: `${emojis.success} ${t("system.tv_trusted", lang)}`, components: [] });
        }
    } catch (err) {
        logger.error("TEMPVOICE", "Menu Error", err);
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ content: `${emojis.error} ${t("system.tv_req_failed", lang, { error: err.message })}` }).catch(() => {});
        } else {
            await interaction.reply({ content: `${emojis.error} ${t("system.tv_req_failed", lang, { error: err.message })}`, flags: 64 }).catch(() => {});
        }
    }
    return true;
}

module.exports = { handleTempVoiceInteraction, handleTempVoiceModal, handleTempVoiceMenu };