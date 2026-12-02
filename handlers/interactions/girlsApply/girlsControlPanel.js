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

async function refreshGirlsControlPanel(interaction, ticketData) {
    const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags } = require("discord.js");
    const emojis = require("../../../data/emojis");

    const claimButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(ticketData.claimedBy ? "girls_apply:unclaim" : "girls_apply:claim")
            .setLabel(ticketData.claimedBy ? t('handlers.tkt_btn_unclaim', getBotLang(_cpI18n)) : t('handlers.tkt_btn_claim', getBotLang(_cpI18n)))
            .setEmoji(ticketData.claimedBy ? emojis.ticketUnclaim : emojis.ticket)
            .setStyle(
                ticketData.claimedBy ? ButtonStyle.Secondary : ButtonStyle.Success
            )
    );

    const container = new ContainerBuilder().addActionRowComponents(claimButton);

    await interaction.editReply({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
        components: [container],
    });
}

module.exports = { refreshGirlsControlPanel };