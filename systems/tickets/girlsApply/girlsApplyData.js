const GirlsApplyTicket = require('../../../models/tickets/GirlsApplyTicket');

async function getGirlsApplyTicketData(channel) {
    const channelId = channel.id || channel;
    try {
        const ticket = await GirlsApplyTicket.findOne({ channelId });
        return ticket;
    } catch (error) {
        console.error("[GirlsApplySystem] Error loading ticket data:", error);
        return null;
    }
}

async function saveGirlsApplyTicket(channelId, data) {
    try {
        const { _id, __v, ...updateData } = data;
        await GirlsApplyTicket.findOneAndUpdate(
            { channelId },
            { $set: updateData },
            { upsert: true, returnDocument: 'after' }
        );
    } catch (error) {
        console.error("[GirlsApplySystem] Error saving ticket data:", error);
    }
}

async function claimGirlsApplyTicket(channelId, userId) {
    const ticket = await GirlsApplyTicket.findOneAndUpdate(
        { channelId, closed: { $ne: true }, $or: [{ claimedBy: null }, { claimedBy: { $exists: false } }] },
        { $set: { claimedBy: userId } },
        { returnDocument: 'after', runValidators: true }
    );
    if (ticket) {
        const { setClaimTimestamp } = require('../core/ticketUtils');
        setClaimTimestamp(channelId, userId);
    }
    return ticket ? ticket.toObject() : null;
}

async function unclaimGirlsApplyTicket(channelId, userId) {
    const ticket = await GirlsApplyTicket.findOneAndUpdate(
        { channelId, claimedBy: userId },
        { $set: { claimedBy: null } },
        { returnDocument: 'after', runValidators: true }
    );
    if (ticket) {
        const { clearClaimTimestamp } = require('../core/ticketUtils');
        clearClaimTimestamp(channelId);
    }
    return ticket ? ticket.toObject() : null;
}

module.exports = { getGirlsApplyTicketData, saveGirlsApplyTicket, claimGirlsApplyTicket, unclaimGirlsApplyTicket };