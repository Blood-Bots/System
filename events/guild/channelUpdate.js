const { getTicketData, saveTicket } = require('../../systems/tickets/ticketSystem');
const logger = require('../../utils/core/logger');

module.exports = {
  name: "channelUpdate",
  async execute(oldChannel, newChannel) {
    try {
      if (!oldChannel || !newChannel) return;
      if (oldChannel.name !== newChannel.name) {
        const ticket = await getTicketData(newChannel).catch(() => null);
        if (ticket && !ticket.renamed) {
          await saveTicket(newChannel.id, { ...ticket, renamed: true }).catch(() => {});
        }
      }
    } catch (err) {
      logger.error("TICKETS", "Error in channelUpdate event:", err);
    }
  }
};

