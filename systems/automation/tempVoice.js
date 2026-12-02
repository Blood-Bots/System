
const { handleVoiceStateUpdate, initializeTempVoice } = require('./tempVoice/voiceManager');
const { handleTempVoiceInteraction, handleTempVoiceModal, handleTempVoiceMenu } = require('./tempVoice/voiceUI');

module.exports = {
  handleVoiceStateUpdate,
  initializeTempVoice,
  handleTempVoiceInteraction,
  handleTempVoiceModal,
  handleTempVoiceMenu
};
