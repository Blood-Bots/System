const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require("discord.js");
const emojis = require("../../data/emojis");
const { getTicketData, canManageTicket, closeTicket } = require('../../systems/tickets/ticketSystem');
const Ticket = require('../../models/tickets/Ticket');
const AdsTicket = require('../../models/tickets/AdsTicket');
const StaffTicket = require('../../models/tickets/StaffTicket');
const ApplyTicket = require('../../models/tickets/ApplyTicket');
const { ticketCache } = require('../../utils/core/cache');
const configProvider = require('../../systems/core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');
async function deleteTicketFromDbAndChannel(channel) {
  try {
    const channelId = channel.id;
    ticketCache.delete(channelId);
    await Ticket.deleteOne({ channelId });
    await ApplyTicket.deleteOne({ channelId });
    await AdsTicket.deleteOne({ channelId });
    await StaffTicket.deleteOne({ channelId });
    try {
      await require('../../models/tickets/ResponsibilitiesTicket').deleteOne({ channelId });
      await require('../../models/tickets/GirlsApplyTicket').deleteOne({ channelId });
    } catch (e) {}
    await channel.delete().catch(() => null);
  } catch (error) {
    console.error("[Delete Command] Error deleting ticket:", error);
  }
}
async function prefixExecute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(
        `${emojis.error} ${t("tickets.guild_only", lang)}`
      ).catch(() => null);
    }
    const channel = message.channel;
    const currentTicket = await getTicketData(channel);
    if (!currentTicket) {
      return message.reply(
        `${emojis.error} ${t("tickets.not_a_ticket", lang)}`
      ).catch(() => null);
    }
    if (!canManageTicket(message.member, currentTicket, true)) {
      return message.reply(
        `${emojis.error} ${t("tickets.no_perm_delete", lang)}`
      ).catch(() => null);
    }

    if (!currentTicket.closed) {
      let hasReplied = false;
      const fakeInteraction = {
        channel: channel,
        user: message.author,
        member: message.member,
        guild: message.guild,
        client: client,
        get replied() {
          return hasReplied;
        },
        get deferred() {
          return false;
        },
        deferReply: async () => {},
        reply: async (options) => {
          hasReplied = true;
          return null;
        },
        followUp: async (options) => {
          return null;
        },
      };
      await closeTicket(fakeInteraction);
    }

    await message.reply(
      `${emojis.warning} ${t("tickets.deleting_soon", lang)}`
    ).catch(() => {
        return channel.send(`${emojis.warning} ${t("tickets.deleting_soon", lang)}`);
    }).catch(() => null);

    setTimeout(async () => {
      if (channel.transcriptPromise) {
        await channel.transcriptPromise.catch(() => null);
      }
      await deleteTicketFromDbAndChannel(channel);
    }, 3000);
  } catch (error) {
    console.error("Error in delete prefix command:", error);
  }
}
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("tickets.guild_only", lang)}`,
        flags: MessageFlags.Ephemeral,
      });
    }
    const channel = interaction.channel;
    const currentTicket = await getTicketData(channel);
    if (!currentTicket) {
      return interaction.reply({
        content: `${emojis.error} ${t("tickets.not_a_ticket", lang)}`,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (!canManageTicket(interaction.member, currentTicket, true)) {
      return interaction.reply({
        content: `${emojis.error} ${t("tickets.no_perm_delete", lang)}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply().catch(() => {});

    if (!currentTicket.closed) {
      const fakeInteraction = {
        channel: channel,
        user: interaction.user,
        member: interaction.member,
        guild: interaction.guild,
        client: interaction.client,
        get replied() {
          return true;
        },
        get deferred() {
          return true;
        },
        deferReply: async () => {},
        reply: async (options) => null,
        followUp: async (options) => null,
      };
      await closeTicket(fakeInteraction);
    }

    await interaction.editReply(
      `${emojis.warning} ${t("tickets.deleting_soon", lang)}`
    ).catch(() => {});

    setTimeout(async () => {
      if (channel.transcriptPromise) {
        await channel.transcriptPromise.catch(() => null);
      }
      await deleteTicketFromDbAndChannel(channel);
    }, 3000);
  } catch (error) {
    if (error.code === 10062 || error.code === 10008 || error.code === 10003) {
      return;
    }
    console.error("Error in delete slash command:", error);
    try {
      const reply = `${emojis.error} ${t("tickets.cmd_error", lang)}`;
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(reply).catch(() => null);
      } else {
        await interaction.reply({ content: reply, flags: MessageFlags.Ephemeral }).catch(() => null);
      }
    } catch (e) {}
  }
}
const data = new SlashCommandBuilder()
  .setName("delete")
  .setDescription("حذف التكت الحالي وحفظ الأرشيف خلال 3 ثوانٍ");
module.exports = {
  name: "delete",
  description: "حذف التكت الحالي وحفظ الأرشيف خلال 3 ثوانٍ",
  execute: prefixExecute,
  data,
  slashExecute,
};
