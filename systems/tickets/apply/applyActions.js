const { MessageFlags } = require("discord.js");
const emojis = require('../../../data/emojis');
const { getApplyTicketData, saveApplyTicket } = require('./applyUtils');
const configProvider = require('../../core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

async function addUserToApplyTicket(interaction, userId) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;
  const ticketData = await getApplyTicketData(channel);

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
      await saveApplyTicket(channel.id, ticketData);
    }

    await interaction.reply({
      content: `${emojis.success} ${t("tickets.user_added", lang, { user: member })}`,
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    console.error("Error adding user to support ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.user_add_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

async function addRoleToApplyTicket(interaction, roleId) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;
  const ticketData = await getApplyTicketData(channel);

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
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    console.error("Error adding role to support ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.role_add_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

async function removeUserFromApplyTicket(interaction, userId) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;
  const ticketData = await getApplyTicketData(channel);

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
      await saveApplyTicket(channel.id, ticketData);
    }

    await interaction.reply({
      content: `${emojis.success} ${t("tickets.user_removed", lang, { user })}`,
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    console.error("Error removing user from support ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.user_remove_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

async function removeRoleFromApplyTicket(interaction, roleId) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;
  const ticketData = await getApplyTicketData(channel);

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
    console.error("Error removing role from support ticket:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("tickets.role_remove_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

module.exports = {
  addUserToApplyTicket,
  addRoleToApplyTicket,
  removeUserFromApplyTicket,
  removeRoleFromApplyTicket
};
