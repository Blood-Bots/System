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

async function handleTicketModals(interaction) {
  if (interaction.customId === "ticket:rename_modal") {
    const newName = interaction.fields.getTextInputValue("ticket:rename_input");
    await renameTicket(interaction, newName);
    return true;
  }

  return false;
}

module.exports = { handleTicketModals };