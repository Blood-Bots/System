const { trackVoice } = require('./statsTracking');
const UserStats = require('../../../models/users/UserStats');
const logger = require('../../../utils/core/logger');

const voiceJoinTimes = new Map();

function startVoiceSession(userId, guildId) {
  if (!voiceJoinTimes.has(userId)) {
    voiceJoinTimes.set(userId, { startTime: Date.now(), guildId });
  }
}

async function endVoiceSession(userId, guildId) {
  if (voiceJoinTimes.has(userId)) {
    const session = voiceJoinTimes.get(userId);
    const duration = Date.now() - session.startTime;
    voiceJoinTimes.delete(userId);

    if (duration > 1000) {
      await trackVoice(userId, guildId, duration);
    }
  }
}

async function saveActiveVoiceSessions() {
  const now = Date.now();
  const promises = [];
  
  for (const [userId, session] of voiceJoinTimes.entries()) {
    const duration = now - session.startTime;
    if (duration > 1000) {
      session.startTime = now;
      promises.push(trackVoice(userId, session.guildId, duration));
    }
  }
  
  if (promises.length > 0) {
    await Promise.all(promises);
  }
}

module.exports = { voiceJoinTimes, startVoiceSession, endVoiceSession, saveActiveVoiceSessions };