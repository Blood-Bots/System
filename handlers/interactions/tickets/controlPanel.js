const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  TextDisplayBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { closeTicket, renameTicket, getTicketData, canManageTicket } = require('../../../systems/tickets/ticketSystem');

async function refreshTicketControlPanel(interaction, ticketData) {
  const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
  } = require("discord.js");
  const emojis = require("../../../data/emojis");

  const claimButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(
        ticketData.claimedBy
          ? "ticket:unclaim_interaction"
          : "ticket:claim_interaction"
      )
      .setLabel(ticketData.claimedBy ? t('handlers.tkt_btn_unclaim', getBotLang(_cpI18n)) : t('handlers.tkt_btn_claim', getBotLang(_cpI18n)))
      .setEmoji(
        ticketData.claimedBy ? emojis.ticketUnclaim : emojis.ticketClaim
      )
      .setStyle(
        ticketData.claimedBy ? ButtonStyle.Secondary : ButtonStyle.Success
      )
  );

  const container = new ContainerBuilder().addActionRowComponents(claimButton);

  try {
    if (interaction.replied || interaction.deferred) {
      await interaction.editReply({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
        components: [container],
      });
    } else {
      await interaction.update({
        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
        components: [container],
      }).catch(err => {
        if (err.code !== 40060) throw err;
      });
    }
  } catch (error) {
    if (error.code === 40060) return;
    console.error("[TicketHandler] Refresh Panel Error:", error);
  }
}

module.exports = { refreshTicketControlPanel };