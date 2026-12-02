const { handleMessage } = require('../../handlers/messageHandler');
const { updateAnalytics } = require('../../utils/features/analyticsHelper');
const { recordTicketMessage } = require('../../utils/features/transcriptUtils');
const processedMessages = new Set();
const MAX_CACHE_SIZE = 1000;
module.exports = {
  name: "messageCreate",
  execute: async (message, client) => {
    if (!message || !message.id) return;
    if (processedMessages.has(message.id)) {
      return;
    }
    processedMessages.add(message.id);
    if (processedMessages.size > MAX_CACHE_SIZE) {
      const oldest = processedMessages.keys().next().value;
      processedMessages.delete(oldest);
    }
    recordTicketMessage(message).catch(() => {});

    const cleanContent = message.content ? message.content.trim().toLowerCase() : '';
    if (message.author.bot && (cleanContent === '$close' || cleanContent === '#close')) {
      try {
        const closeCommand = require('../../commands/ticket/close');
        await closeCommand.execute(client, message, []);
        return;
      } catch (err) {
        console.error('[messageCreate] Bot close command execution error:', err);
      }
    }

    if (message.guild && !message.author.bot) {
        const { checkDiscordLinks, checkLinks } = require('../../systems/protection/links');
        const { checkMentions } = require('../../systems/protection/mentions');
        const { checkPhishingLinks } = require('../../systems/protection/phishing');

        const handledPhishing = await checkPhishingLinks(message).catch(() => false);
        if (handledPhishing) return;

        const handledDiscordLink = await checkDiscordLinks(message).catch(() => false);
        if (handledDiscordLink) return;

        const handledLink = await checkLinks(message).catch(() => false);
        if (handledLink) return;

        const handledMention = await checkMentions(message).catch(() => false);
        if (handledMention) return;

        await updateAnalytics(message.guild.id, { messages: 1 });
    }

    handleMessage(client, message).catch((err) => {
      const logger = require('../../utils/core/logger');
      logger.error("MESSAGE_CREATE", "Error in handleMessage", err);
    });
  },
};
