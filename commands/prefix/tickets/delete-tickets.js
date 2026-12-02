const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits, ChannelType } = require("discord.js");
const emojis = require("../../../data/emojis");
const Ticket = require('../../../models/tickets/Ticket');
const ApplyTicket = require('../../../models/tickets/ApplyTicket');
const AdsTicket = require('../../../models/tickets/AdsTicket');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("tickets.guild_only", lang)}`);
    }
    if (!message.member?.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply(
        `${emojis.error} ${t("tickets.del_tickets_no_perm", lang)}`
      );
    }
    const allChannels = message.guild.channels.cache.filter(
      (ch) => ch.type === ChannelType.GuildText
    );
    const channels = Array.from(allChannels.values());
    if (channels.length === 0) {
      return message.reply(`${emojis.info} ${t("tickets.del_tickets_no_channels", lang)}`);
    }
    let deletedCount = 0;
    let failedCount = 0;
    const statusMsg = await message.reply(
      `${emojis.info} ${t("tickets.del_tickets_progress", lang)}`
    );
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
    try {
      if (statusMsg.editable) {
        await statusMsg.edit(
          `${emojis.success} ${t("tickets.del_tickets_done", lang)}\n` +
            `${emojis.success} ${t("tickets.del_tickets_count", lang, { count: deletedCount })}\n` +
            (failedCount > 0
              ? `${emojis.failed} ${t("tickets.del_tickets_failed", lang, { count: failedCount })}`
              : "")
        );
      }
    } catch (ignore) {
    }
  } catch (error) {
    console.error("Error in delete-tickets command:", error);
    try {
      await message.reply(`${emojis.error} ${t("tickets.cmd_error", lang)}`);
    } catch (replyError) {
      console.error("Error sending error message:", replyError);
    }
  }
}
module.exports = {
  name: "delete-tickets",
  description: "حذف جميع التكتات المغلقة (Closed Tickets)",
  execute,
};
