const { updateAnalytics } = require('../../utils/features/analyticsHelper');
const { logMemberLeave } = require('../../utils/inviteTracker');
const { autoCloseAndDeleteTicket, cleanupTicketDb } = require('../../systems/tickets/core/actions/ticketAutoClose');
const Ticket = require('../../models/tickets/Ticket');
const ApplyTicket = require('../../models/tickets/ApplyTicket');
const AdsTicket = require('../../models/tickets/AdsTicket');
const StaffTicket = require('../../models/tickets/StaffTicket');
const ResponsibilitiesTicket = require('../../models/tickets/ResponsibilitiesTicket');
const GirlsApplyTicket = require('../../models/tickets/GirlsApplyTicket');
const logger = require('../../utils/core/logger');
const configProvider = require('../../systems/core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');

module.exports = {
  name: "guildMemberRemove",
  async execute(member) {
    updateAnalytics(member.guild.id, { leaves: 1 }).catch(() => {});
    await logMemberLeave(member).catch(() => {});

    try {
      const tickets = await Promise.all([
        Ticket.find({ userId: member.id, closed: { $ne: true } }).lean(),
        StaffTicket.find({ userId: member.id, closed: { $ne: true } }).lean(),
        ApplyTicket.find({ userId: member.id, closed: { $ne: true } }).lean(),
        AdsTicket.find({ userId: member.id, closed: { $ne: true } }).lean(),
        GirlsApplyTicket.find({ userId: member.id, closed: { $ne: true } }).lean(),
        ResponsibilitiesTicket.find({ userId: member.id, closed: { $ne: true } }).lean()
      ]);

      const allMemberTickets = tickets.flat().filter(Boolean);
      for (const tDoc of allMemberTickets) {
        const channel = await member.guild.channels.fetch(tDoc.channelId).catch(() => null);
        if (channel) {
          logger.info("TICKETS", `Auto-closing & deleting ticket channel ${channel.name} because member ${member.id} left the guild.`);
          await autoCloseAndDeleteTicket(channel, tDoc, t("events.ticket_leave_reason", getBotLang(configProvider)), member.user);
        } else {
          await cleanupTicketDb(tDoc.channelId);
        }
      }
    } catch (err) {
      logger.error("TICKETS", `Error handling ticket auto-close on member leave (${member.id}):`, err);
    }
  },
};
