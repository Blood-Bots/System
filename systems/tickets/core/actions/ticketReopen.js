const { ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const emojis = require('../../../../data/emojis');
const configProvider = require('../../../core/configProvider');
const logger = require('../../../../utils/core/logger');
const { getTicketData, saveTicket, canManageTicket } = require('../ticketUtils');
const { t, getBotLang } = require('../../../../utils/core/i18n');


async function reopenTicket(interaction) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;

  const { ticketCache } = require("../../../../utils/core/cache");
  ticketCache.delete(channel.id);

  const currentTicket = await getTicketData(channel);

  if (!currentTicket) {
    const response = `${emojis.error} ${t("tickets.not_a_ticket", lang)}`;
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: response, ephemeral: true });
    } else {
      await interaction.reply({ content: response, ephemeral: true });
    }
    return;
  }

  if (!currentTicket.closed) {
    const response = `${emojis.error} ${t("tickets.already_open", lang)}`;
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: response, ephemeral: true });
    } else {
      await interaction.reply({ content: response, ephemeral: true });
    }
    return;
  }

  let allowedRoles = [];
  if (currentTicket.ticketType === "Ads") {
    if (configProvider.get("ADS_SUPPORT_ROLE_ID"))
      allowedRoles.push(String(configProvider.get("ADS_SUPPORT_ROLE_ID")).trim());
  } else {
    if (configProvider.get("SUPPORT_ROLES"))
      allowedRoles = configProvider.getArray("SUPPORT_ROLES");
  }

  const hasSupportRole = allowedRoles.some((roleId) =>
    interaction.member?.roles.cache.has(roleId)
  );

  if (
    !hasSupportRole &&
    !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
  ) {
    const response = `${emojis.error} ${t("tickets.no_perm_reopen", lang)}`;
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: response, flags: MessageFlags.Ephemeral });
    } else {
      await interaction.reply({ content: response, flags: MessageFlags.Ephemeral });
    }
    return;
  }

  try {
    let newName = channel.name.replace(/^closed-/, "");

    if (!newName || newName.length < 2) {
      newName = `ticket-${currentTicket.number || "reopened"}`;
    }

    await channel.setName(newName);

    await saveTicket(channel.id, { ...currentTicket, closed: false });

    ticketCache.delete(channel.id);

    let PARENT_ID = configProvider.get("CATEGORY_ID");

    const rawType = (currentTicket.ticketType || currentTicket.applyType || "").toLowerCase();
    const isGirlsTicket = rawType.includes("girls") || rawType.includes("بنات") || currentTicket.applyType === "apply_girls" || currentTicket.applyType === "girls_verify";

    if (currentTicket.ticketType === "Ads") {
      if (configProvider.get("ADS_CATEGORY_ID")) PARENT_ID = configProvider.get("ADS_CATEGORY_ID");
    } else if (currentTicket.ticketType === "Staff") {
      if (configProvider.get("STAFF_CATEGORY_ID"))
        PARENT_ID = configProvider.get("STAFF_CATEGORY_ID");
    } else if (currentTicket.ticketType === "Responsibilities") {
      if (configProvider.get("RESPONSIBILITIES_CATEGORY_ID"))
        PARENT_ID = configProvider.get("RESPONSIBILITIES_CATEGORY_ID");
    } else if (isGirlsTicket) {
      if (configProvider.get("GIRLS_APPLY_CATEGORY_ID"))
        PARENT_ID = configProvider.get("GIRLS_APPLY_CATEGORY_ID");
    } else if (currentTicket.applyType) {
      if (configProvider.get("APPLY_CATEGORY_ID"))
        PARENT_ID = configProvider.get("APPLY_CATEGORY_ID");
    }

    if (PARENT_ID) {
      await channel
        .setParent(PARENT_ID)
        .catch((err) => logger.error("TICKETS", "Could not move channel back", err));
    }

    await channel.permissionOverwrites
      .edit(interaction.guild.id, {
        ViewChannel: false,
      })
      .catch(() => { });

    if (currentTicket.userId) {
      await channel.permissionOverwrites
        .edit(currentTicket.userId, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        })
        .catch(() => { });
    }

    if (currentTicket.addedUsers && Array.isArray(currentTicket.addedUsers)) {
      for (const userId of currentTicket.addedUsers) {
        await channel.permissionOverwrites
          .edit(userId, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true,
          })
          .catch(() => { });
      }
    }

    let supportRoleIds = [];
    if (currentTicket.ticketType === "Ads") {
      if (configProvider.get("ADS_SUPPORT_ROLE_ID")) {
        supportRoleIds.push(String(configProvider.get("ADS_SUPPORT_ROLE_ID")).trim());
      }
    } else if (isGirlsTicket) {
      if (configProvider.get("GIRLS_APPLICATION_ROLE_ID")) {
        supportRoleIds = configProvider.getArray("GIRLS_APPLICATION_ROLE_ID");
      }
    } else if (currentTicket.ticketType === "Responsibilities") {
      if (configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID")) {
        supportRoleIds = [String(configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID")).trim()];
      }
    } else if (currentTicket.applyType) {
      if (configProvider.get("APPLY_ROLES")) {
        supportRoleIds = configProvider.getArray("APPLY_ROLES");
      }
    } else {
      if (configProvider.get("SUPPORT_ROLES")) {
        supportRoleIds = configProvider.getArray("SUPPORT_ROLES");
      }
    }

    for (const roleId of supportRoleIds) {
      await channel.permissionOverwrites
        .edit(roleId, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          ManageMessages: true,
        })
        .catch(() => { });
    }

    await channel.permissionOverwrites
      .edit(interaction.client.user.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
        ManageMessages: true,
      })
      .catch(() => { });

    const response = `${emojis.success} ${t("tickets.reopened_by", lang, { user: interaction.user })}`;
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: response });
    } else {
      await interaction.reply({ content: response });
    }
  } catch (error) {
    console.error("Error reopening ticket:", error);
    const response = `${emojis.error} ${t("tickets.reopen_error", lang)}`;
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: response, ephemeral: true });
    } else {
      await interaction.reply({ content: response, ephemeral: true });
    }
  }
}

module.exports = { reopenTicket };