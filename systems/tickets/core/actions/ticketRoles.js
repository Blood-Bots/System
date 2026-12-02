const { ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const emojis = require('../../../../data/emojis');
const configProvider = require('../../../core/configProvider');
const logger = require('../../../../utils/core/logger');
const { getTicketData, saveTicket, canManageTicket } = require('../ticketUtils');
const { t, getBotLang } = require('../../../../utils/core/i18n');


async function addRoleToTicket(interaction, roleId) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;
  const ticketData = await getTicketData(channel);

  if (!ticketData) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.not_a_ticket", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (ticketData.closed) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.closed_cannot_add_role", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    const role = await channel.guild.roles.fetch(roleId);

    await channel.permissionOverwrites.edit(role.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
    });

    await interaction.reply({
      content: `${emojis.success} ${t("tickets.role_added", lang, { role })}`,
      ephemeral: true,
    });
  } catch (error) {
    console.error("Error adding role to ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.role_add_err", lang)}`,
      ephemeral: true,
    });
  }
}

async function removeRoleFromTicket(interaction, roleId) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;
  const ticketData = await getTicketData(channel);

  if (!ticketData) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.not_a_ticket", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (ticketData.closed) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.closed_cannot_remove_role", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    const role = await channel.guild.roles.fetch(roleId);

    await channel.permissionOverwrites.delete(roleId);

    await interaction.reply({
      content: `${emojis.success} ${t("tickets.role_removed", lang, { role })}`,
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    console.error("Error removing role from ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.role_remove_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

module.exports = { addRoleToTicket, removeRoleFromTicket };