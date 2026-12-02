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
const { getGirlsApplyTicketData, saveGirlsApplyTicket, createGirlsApplyTicket } = require('../../../systems/tickets/girlsApplySystem');
const { addPoints } = require('../../../systems/core/statsSystem');

async function handleGirlsApplyActions(interaction) {
    if (interaction.customId === "girls_apply:actions") {
        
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
                content: t('handlers.ga_staff_only', getBotLang(_cpI18n), { emoji: emojis.error }),
                flags: MessageFlags.Ephemeral,
            });
            return true;
        }

        const value = interaction.values[0];
        const menuResponses = require("../../../data/applyMenuResponses");
        const selectedOption = menuResponses.find((opt) => opt.value === value);

        const selectMenuOptions = menuResponses.map((option) => ({
            label: option.label,
            value: option.value,
            emoji: option.emoji || undefined,
        }));

        const selectMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("girls_apply:actions")
                .setPlaceholder("Select an option")
                .addOptions(selectMenuOptions)
        );

        if (value === "add") {
            if (!interaction.deferred && !interaction.replied) {
                await interaction.deferUpdate().catch((err) => {
                    if (err.code !== 40060 && err.code !== 10062) throw err;
                });
            }

            const prefix = configProvider.get("PREFIX") || "$";
            await interaction.followUp({
                content: t('handlers.tkt_add_hint', getBotLang(_cpI18n), { emoji: emojis.error, prefix }),
                flags: MessageFlags.Ephemeral,
            });
            return true;
        }

        if (selectedOption && selectedOption.response) {
            if (!interaction.deferred && !interaction.replied) {
                await interaction.deferUpdate().catch((err) => {
                    if (err.code !== 40060 && err.code !== 10062) throw err;
                });
            }

            await interaction.followUp({
                content: selectedOption.response,
                flags: MessageFlags.Ephemeral,
            });
            return true;
        }

        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferUpdate().catch((err) => {
                if (err.code !== 40060 && err.code !== 10062) throw err;
            });
        }
        return true;
    }
    return false;
}

module.exports = { handleGirlsApplyActions };