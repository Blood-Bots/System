
const { recordTicketMessage, generateTranscriptData } = require('./transcript/dataCollector');
const { renderTranscriptHtml } = require('./transcript/htmlRenderer');

module.exports = {
  recordTicketMessage,
  generateTranscriptData,
  renderTranscriptHtml
};
