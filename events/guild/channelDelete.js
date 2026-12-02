const TempChannel = require('../../models/features/TempChannel');
const logger = require('../../utils/core/logger');
const { cleanupTicketDb } = require('../../systems/tickets/core/actions/ticketAutoClose');
const { clearClaimTimestamp } = require('../../systems/tickets/core/ticketUtils');
const { clearInactivityWarning } = require('../../systems/tickets/ticketInactivityChecker');
const { cleanupDeletedLogChannel } = require('../../systems/core/logSetupSystem');

module.exports = {
    name: "channelDelete",
    execute: async (channel) => {
        if (!channel || !channel.id) return;

        if (channel.type === 2) {
            try {
                const deleted = await TempChannel.deleteOne({ channelId: channel.id });
                if (deleted.deletedCount > 0) {
                    logger.info("TEMPVOICE", `Removed tracked channel ${channel.id} from database (manually deleted).`);
                }
            } catch (err) {
                logger.error("TEMPVOICE", `Error cleaning up deleted channel ${channel.id}`, err);
            }
            return;
        }

        try {
            clearClaimTimestamp(channel.id);
            clearInactivityWarning(channel.id);
            await cleanupTicketDb(channel.id);
        } catch (err) {
            logger.error("TICKETS", `Error cleaning up deleted ticket channel ${channel.id}`, err);
        }

        if (channel.guildId) {
            try {
                const cleared = await cleanupDeletedLogChannel(channel.guildId, channel.id);
                if (cleared > 0) {
                    logger.info("LOGS", `Cleared ${cleared} log event(s) from dashboard after manual deletion of channel ${channel.id}.`);
                }
            } catch (err) {
                logger.error("LOGS", `Error cleaning up deleted log channel ${channel.id}`, err);
            }
        }
    }
};
