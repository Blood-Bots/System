const {
  startVoiceSession,
  endVoiceSession,
} = require('../../systems/core/statsSystem');

function isEligibleForVoice(state) {
  if (!state || !state.channelId) return false;
  
  if (state.member?.user?.bot) return false;
  
  if (state.channelId === state.guild?.afkChannelId) return false;
  
  if (state.mute || state.selfMute || state.deaf || state.selfDeaf) return false;
  
  return true;
}

module.exports = {
  name: "voiceStateUpdate",
  execute: async (oldState, newState, client) => {
    const { handleVoiceStateUpdate } = require('../../systems/automation/tempVoice');
    await handleVoiceStateUpdate(oldState, newState);
    const member = newState.member || oldState.member;
    if (!member || !member.user || member.user.bot) return;
    const userId = member.id;
    const guildId = newState.guild.id;
    if (newState.channelId) {
      const { isBlacklisted } = require('../../systems/moderation/blacklistSystem');
      if (await isBlacklisted(userId)) {
        try {
          return await newState.disconnect();
        } catch (e) {
          console.error(`[Blacklist] Failed to disconnect user ${userId}:`, e);
        }
      }
    }

    const wasEligible = isEligibleForVoice(oldState);
    const isEligible = isEligibleForVoice(newState);

    if (!wasEligible && isEligible) {
      startVoiceSession(userId, guildId);
    } else if (wasEligible && !isEligible) {
      await endVoiceSession(userId, guildId);
    } else if (wasEligible && isEligible && oldState.channelId !== newState.channelId) {
      await endVoiceSession(userId, guildId);
      startVoiceSession(userId, guildId);
    }
  },
};
