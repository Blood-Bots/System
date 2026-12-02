const { ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const emojis = require('../../../../data/emojis');
const configProvider = require('../../../core/configProvider');
const logger = require('../../../../utils/core/logger');
const { getTicketData, saveTicket, canManageTicket } = require('../ticketUtils');
const { t, getBotLang } = require('../../../../utils/core/i18n');


async function addUserToTicket(interaction, userId) {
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
      content: `${emojis.error} ${t("tickets.closed_cannot_add", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    const member = await channel.guild.members.fetch(userId);

    await channel.permissionOverwrites.edit(member.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
    });

    if (!ticketData.addedUsers) {
      ticketData.addedUsers = [];
    }
    if (!ticketData.addedUsers.includes(userId)) {
      ticketData.addedUsers.push(userId);
      await saveTicket(channel.id, ticketData);
    }

    await interaction.reply({
      content: `${emojis.success} ${t("tickets.user_added", lang, { user: member })}`,
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    console.error("Error adding user to ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.user_add_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

async function removeUserFromTicket(interaction, userId) {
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
      content: `${emojis.error} ${t("tickets.closed_cannot_remove", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    const member = await channel.guild.members.fetch(userId).catch(() => null);
    const user = member
      ? member.user
      : await interaction.client.users.fetch(userId);

    await channel.permissionOverwrites.delete(userId);

    if (ticketData.addedUsers && ticketData.addedUsers.includes(userId)) {
      ticketData.addedUsers = ticketData.addedUsers.filter(
        (id) => id !== userId
      );
      await saveTicket(channel.id, ticketData);
    }

    await interaction.reply({
      content: `${emojis.success} ${t("tickets.user_removed", lang, { user })}`,
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    console.error("Error removing user from ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.user_remove_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

module.exports = { addUserToTicket, removeUserFromTicket };