const { PermissionFlagsBits, ChannelType } = require("discord.js");
const emojis = require("../../../data/emojis");
const Ticket = require('../../../models/tickets/Ticket');
const ApplyTicket = require('../../../models/tickets/ApplyTicket');
const AdsTicket = require('../../../models/tickets/AdsTicket');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function execute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (
      !interaction.member?.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    await interaction.deferReply({ ephemeral: true });
    const allChannels = interaction.guild.channels.cache.filter(
      (ch) => ch.type === ChannelType.GuildText
    );
    const channels = Array.from(allChannels.values());
    if (channels.length === 0) {
      return interaction.editReply(
        `${emojis.info} ${t("tickets.del_tickets_no_channels", lang)}`
      );
    }
    let deletedCount = 0;
    let failedCount = 0;
    for (const channel of channels) {
      try {
        const channelId = channel.id;
        let ticketData = await Ticket.findOne({ channelId }).lean();
        if (!ticketData) {
          ticketData = await ApplyTicket.findOne({ channelId }).lean();
        }
        if (!ticketData) {
          ticketData = await AdsTicket.findOne({ channelId }).lean();
        }
        const isClosed =
          channel.name.startsWith("closed-") ||
          (ticketData && ticketData.closed);
        if (!isClosed) {
          continue; 
        }
        await Ticket.deleteOne({ channelId });
        await ApplyTicket.deleteOne({ channelId });
        await AdsTicket.deleteOne({ channelId });
        await channel.delete();
        deletedCount++;
      } catch (error) {
        console.error(
          `[delete-tickets Command] Error deleting channel ${channel.id}:`,
          error
        );
        failedCount++;
      }
    }
    await interaction.editReply(
      `${emojis.success} ${t("tickets.del_tickets_done", lang)}\n` +
        `${emojis.success} ${t("tickets.del_tickets_count", lang, { count: deletedCount })}\n` +
        (failedCount > 0
          ? `${emojis.failed} ${t("tickets.del_tickets_failed", lang, { count: failedCount })}`
          : "")
    );
  } catch (error) {
    console.error("Error in delete-tickets command:", error);
    try {
      const reply = `${emojis.error} ${t("tickets.cmd_error", lang)}`;
      if (interaction.deferred) {
        await interaction.editReply(reply);
      } else {
        await interaction.reply({ content: reply, ephemeral: true });
      }
    } catch (replyError) {
      console.error("Error sending error message:", replyError);
    }
  }
}
module.exports = { execute };
