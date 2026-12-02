const { setSnipe } = require('../../utils/features/snipeCache');
const { untrackMessage } = require('../../systems/core/statsSystem');
const { updateAnalytics } = require('../../utils/features/analyticsHelper');

module.exports = {
  name: "messageDelete",
  execute: async (message) => {
    setSnipe(message);

    if (message && message.guild && message.author && !message.author.bot) {
      await untrackMessage(message.author.id, message.guild.id, message.id).catch(() => {});
      await updateAnalytics(message.guild.id, { messages: -1 }).catch(() => {});
    }
  },
};

