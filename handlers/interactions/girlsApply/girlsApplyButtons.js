const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const configProvider = require('../../../systems/core/configProvider');
const {
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    EmbedBuilder,
    PermissionFlagsBits,
    ContainerBuilder
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { getGirlsApplyTicketData, saveGirlsApplyTicket, claimGirlsApplyTicket, unclaimGirlsApplyTicket } = require('../../../systems/tickets/girlsApplySystem');
const { addPoints } = require('../../../systems/core/statsSystem');
const { refreshGirlsControlPanel } = require('./girlsControlPanel');

async function handleGirlsApplyButtons(interaction) {
    const customId = interaction.customId;

    if (customId === "girls_apply:apply_girls_button") {
        const modal = new ModalBuilder()
            .setCustomId("girls_apply:modal")
            .setTitle(t('handlers.ga_modal_verify_t', getBotLang(_cpI18n)));

        modal.addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId("details")
                    .setLabel(t('handlers.app_m_girl_info', getBotLang(_cpI18n)))
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            )
        );

        await interaction.showModal(modal).catch((err) => {
            if (err.code !== 40060 && err.code !== 10062) throw err;
        });

        return true;
    }

    if (customId === "girls_apply:claim" || customId === "girls_apply:unclaim") {

        const channel = interaction.channel;
        const user = interaction.user;

        const ticketData = await getGirlsApplyTicketData(channel.id);
        if (!ticketData) return false;

        const APPLY_ROLES = configProvider.getArray("GIRLS_APPLICATION_ROLE_ID")
            .filter(r => r && interaction.guild.roles.cache.has(String(r).trim()));

        const mgmtRoles = configProvider.getArray("GIRLS_APPLY_MANAGEMENT_ROLE_ID")
            .filter(r => r && interaction.guild.roles.cache.has(String(r).trim()));
        for (const role of mgmtRoles) {
            if (!APPLY_ROLES.includes(role)) {
                APPLY_ROLES.push(role);
            }
        }

        const isStaff = interaction.member.roles.cache.some((role) =>
            APPLY_ROLES.includes(role.id)
        );

        if (
            !isStaff &&
            !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
        ) {
            await interaction.reply({
                content: t('handlers.ga_btn_staff_only', getBotLang(_cpI18n), { emoji: emojis.error }),
                flags: MessageFlags.Ephemeral,
            });
            return true;
        }

        if (customId === "girls_apply:claim") {
            try {
                await interaction.deferUpdate();
            } catch (deferError) {
                console.error("[GirlsApplyHandler] Failed to defer update for claim:", deferError);
                return true;
            }
            const claimedTicket = await claimGirlsApplyTicket(channel.id, user.id);
            if (!claimedTicket) {
                const currentTicketData = await getGirlsApplyTicketData(channel.id);
                await interaction.followUp({
                    content: t('handlers.tkt_already_claimed', getBotLang(_cpI18n), { emoji: emojis.error, userId: currentTicketData?.claimedBy || '' }),
                    flags: MessageFlags.Ephemeral,
                });
                return true;
            }
            Object.assign(ticketData, claimedTicket);

            const applicantId = ticketData.userId;
            const overwrites = channel.permissionOverwrites.cache;
            for (const [id, overwrite] of overwrites) {
                if (overwrite.type === 1 && id !== applicantId && id !== user.id) {
                    await channel.permissionOverwrites.delete(id).catch(() => null);
                }
            }

            for (const roleId of APPLY_ROLES) {
                if (!roleId) continue;
                if (mgmtRoles.includes(roleId)) continue;

                const cleanRoleId = String(roleId).trim();
                if (!/^\d{17,20}$/.test(cleanRoleId) || !channel.guild.roles.cache.has(cleanRoleId)) continue;

                await channel.permissionOverwrites.edit(cleanRoleId, {
                    SendMessages: false,
                }).catch(() => null);
            }

            await channel.permissionOverwrites.edit(user.id, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true,
            });

            if (applicantId && applicantId !== user.id) {
                await channel.permissionOverwrites.edit(applicantId, {
                    ViewChannel: true,
                    SendMessages: true,
                    ReadMessageHistory: true,
                });
            }

            await refreshGirlsControlPanel(interaction, ticketData);

            await addPoints(user.id, interaction.guild.id, 1);

            await interaction.followUp({
                content: t('handlers.tkt_claimed_ok', getBotLang(_cpI18n), { emoji: emojis.success, user }),
                ephemeral: false,
            });
            return true;
        }

        if (customId === "girls_apply:unclaim") {
            if (ticketData.claimedBy !== user.id) {
                await interaction.reply({
                    content: t('handlers.tkt_not_claimer', getBotLang(_cpI18n), { emoji: emojis.error }),
                    flags: MessageFlags.Ephemeral,
                });
                return true;
            }

            try {
                await interaction.deferUpdate();
            } catch (deferError) {
                console.error("[GirlsApplyHandler] Failed to defer update for unclaim:", deferError);
                return true;
            }
            const updatedTicketData = await unclaimGirlsApplyTicket(channel.id, user.id);
            if (!updatedTicketData) {
                await interaction.followUp({
                    content: t('handlers.tkt_not_claimer', getBotLang(_cpI18n), { emoji: emojis.error }),
                    flags: MessageFlags.Ephemeral,
                });
                return true;
            }
            const oldClaimerId = user.id;
            Object.assign(ticketData, updatedTicketData);

            for (const roleId of APPLY_ROLES) {
                if (!roleId) continue;
                const cleanRoleId = String(roleId).trim();
                if (!/^\d{17,20}$/.test(cleanRoleId) || !channel.guild.roles.cache.has(cleanRoleId)) continue;

                await channel.permissionOverwrites.edit(cleanRoleId, {
                    SendMessages: true,
                }).catch(() => null);
            }

            if (oldClaimerId) {
                await channel.permissionOverwrites.delete(oldClaimerId).catch(() => null);
            }

            await refreshGirlsControlPanel(interaction, ticketData);

            await interaction.followUp({
                content: t('handlers.tkt_unclaimed_ok', getBotLang(_cpI18n), { emoji: emojis.ticketUnclaim, user }),
                ephemeral: false,
            });
            return true;
        }
    }

    return false;
}

module.exports = { handleGirlsApplyButtons };
