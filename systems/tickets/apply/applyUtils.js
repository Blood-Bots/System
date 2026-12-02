const emojis = require('../../../data/emojis');
const Counter = require('../../../models/guild/Counter');

async function nextApplyTicket() {
  return await Counter.getNextSequence("support");
}

function timeAgo(timestamp) {
  const unixTimestamp = Math.floor(timestamp / 1000);
  return `<t:${unixTimestamp}:R>`;
}

function getApplyTypeEmoji(applyType) {
  return emojis.ticket;
}

async function getApplyTicketData(channel) {
  const channelId = channel.id || channel;
  try {
    const ticket = await require('../../../models/tickets/ApplyTicket').findOne({
      channelId,
    });
    return ticket;
  } catch (error) {
    console.error("[ApplySystem] Error loading ticket data:", error);
    return null;
  }
}

async function saveApplyTicket(channelId, data) {
  try {
    const { _id, __v, ...updateData } = data;
    await require('../../../models/tickets/ApplyTicket').findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (error) {
    console.error("[ApplySystem] Error saving ticket data:", error);
  }
}

async function claimApplyTicket(channelId, userId) {
  const Model = require('../../../models/tickets/ApplyTicket');
  const ticket = await Model.findOneAndUpdate(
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

async function unclaimApplyTicket(channelId, userId) {
  const Model = require('../../../models/tickets/ApplyTicket');
  const ticket = await Model.findOneAndUpdate(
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

module.exports = {
  nextApplyTicket,
  timeAgo,
  getApplyTypeEmoji,
  getApplyTicketData,
  saveApplyTicket,
  claimApplyTicket,
  unclaimApplyTicket
};
