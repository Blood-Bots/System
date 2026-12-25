const { ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require("discord.js");
const emojis = require('../../../../data/emojis');
const configProvider = require('../../../core/configProvider');
const logger = require('../../../../utils/core/logger');
const { getTicketData, saveTicket, canManageTicket } = require('../ticketUtils');
const { t, getBotLang } = require('../../../../utils/core/i18n');


async function renameTicket(interaction, newName) {
  const lang = getBotLang(configProvider);
  const channel = interaction.channel;
  const currentTicket = await getTicketData(channel);

  if (!currentTicket) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.not_a_ticket", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (currentTicket.closed) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.closed_cannot_rename", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (!canManageTicket(interaction.member, currentTicket)) {
    const response = `${emojis.error} ${t("tickets.no_perm_rename", lang)}`;
    if (interaction.deferred || interaction.replied) {
      return interaction.followUp({
        content: response,
        flags: MessageFlags.Ephemeral,
      });
    }
    return interaction.reply({
      content: response,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (!newName || newName.length < 1 || newName.length > 100) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.rename_length_err", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const sanitizedName = newName
    .replace(/\s+/g, "-")
    .replace(/[^\u0000-\u007F\u0600-\u06FF0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!sanitizedName) {
    return await interaction.reply({
      content: `${emojis.error} ${t("tickets.rename_invalid", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    if (
      interaction.deferReply &&
      !interaction.replied &&
      !interaction.deferred
    ) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
    }

    await channel.setName(sanitizedName);
    await saveTicket(channel.id, { ...currentTicket, renamed: true }).catch(() => {});

    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({
        content: `${emojis.success} ${t("tickets.rename_success", lang, { name: sanitizedName })}`,
      }).catch(() => {});
    } else {
      await interaction.reply({
        content: `${emojis.success} ${t("tickets.rename_success", lang, { name: sanitizedName })}`,
        flags: MessageFlags.Ephemeral,
      }).catch(() => {});
    }
  } catch (error) {
    if (error?.code === 10003) {
      return;
    }
    console.error("Error renaming ticket:", error);
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({
        content: `${emojis.error} ${t("tickets.rename_error", lang)}`,
      }).catch(() => {});
    } else {
      await interaction.reply({
        content: `${emojis.error} ${t("tickets.rename_error", lang)}`,
        flags: MessageFlags.Ephemeral,
      }).catch(() => {});
    }
  }
}

module.exports = { renameTicket };