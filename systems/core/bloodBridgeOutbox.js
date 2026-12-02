let nextId = 1;
const events = [];
const messageStats = new Map();

function enqueueEvent(target, type, data) {
  const event = { id: nextId++, target, type, data, source: 'Blood-System', createdAt: new Date().toISOString() };
  events.push(event);
  if (events.length > 200) events.shift();
  return event;
}

function updateMessageStats({ userId, guildId, messages }) {
  messageStats.set(`${guildId}:${userId}`, { userId, guildId, messages, updatedAt: new Date().toISOString() });
  if (messageStats.size > 5000) messageStats.delete(messageStats.keys().next().value);
}

function pull(afterId) {
  const cursor = Math.max(0, Number(afterId) || 0);
  return { latestId: nextId - 1, events: events.filter(event => event.id > cursor), messageStats: [...messageStats.values()] };
}

module.exports = { enqueueEvent, updateMessageStats, pull };
