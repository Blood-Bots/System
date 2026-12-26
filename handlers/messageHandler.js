const { handlePrefixCommand, handleAliasCommand } = require("./commandHandler");
const { PermissionFlagsBits } = require("discord.js");
const path = require("path");
const fs = require("fs");

const DailyMessages = require('../models/users/DailyMessages');
const configProvider = require('../systems/core/configProvider');
const { handleInteraction } = require('../systems/automation/autoInteractionSystem');
const logger = require('../utils/core/logger');

const { getAsset } = require('../utils/core/assetHelper');

const userGameStates = new Map();

async function handleMessage(client, message) {
  if (!message.guild) return;
  if (client.user && message.author.id === client.user.id) return;

  const { handleAutomationMessage } = require('../systems/automation/automationEngine');
  const automationHandled = await handleAutomationMessage(client, message).catch((err) => {
    logger.error("AUTOMATION_ENGINE", "Unhandled error in handleAutomationMessage", err);
    return false;
  });
  if (automationHandled) return;

  if (message.author.bot) return;

  if (!message.channel) {
    try {
      await client.channels.fetch(message.channelId);
    } catch (e) {
      logger.error("MESSAGE_HANDLER", `Failed to fetch channel ${message.channelId}`, e);
      return;
    }
  }

  const { isBlacklisted } = require('../systems/moderation/blacklistSystem');
  if (await isBlacklisted(message.author.id)) {
    try {
      await message.delete();
    } catch (e) { }
    return;
  }

  const { trackMessage } = require('../systems/core/statsSystem');
  const userId = message.author.id;
  const currentGuildId = String(message.guild.id);
  let state = userGameStates.get(userId) || { count: 0, nextIsGame: false };
  let isGameMessage = false;

  if (message.content.startsWith(".")) {
    isGameMessage = true;
    state.nextIsGame = true;
  } else if (state.nextIsGame) {
    isGameMessage = true;
    state.nextIsGame = false;
  }

  if (isGameMessage) {
    state.count += 1;
    if (state.count >= 5) {
      trackMessage(userId, currentGuildId, message.content, message.id, message.channelId);
      state.count = 0;
    }
    userGameStates.set(userId, state);
  } else {
    state.nextIsGame = false;
    userGameStates.set(userId, state);
    trackMessage(userId, currentGuildId, message.content, message.id, message.channelId);
  }

  const prefix = configProvider.get("PREFIX", "$");
  if (prefix && message.content.startsWith(prefix)) {
    await handlePrefixCommand(client, message, prefix);
    return;
  }

  if (message.content.trim().toLowerCase() === "خط") {
    if (message.member?.permissions.has(PermissionFlagsBits.Administrator)) {
      try {
        await message.delete().catch(() => { });

        const lineAsset = getAsset("line");
        if (lineAsset?.exists) {
          const fileOrUrl = lineAsset.attachment || lineAsset.url;
          if (fileOrUrl) {
            await message.channel.send({
              files: [fileOrUrl],
            });
          } else {
            logger.error("LINE", `Line asset not found`);
          }
        } else {
          logger.error("LINE", `Line asset not found`);
        }
      } catch (error) {
        logger.error("LINE", "Error", error);
      }
      return;
    }
  }

  const aliasHandled = await handleAliasCommand(client, message);
  if (aliasHandled) return;

  const { checkAutoResponse } = require('../systems/automation/autoResponses');
  if (await checkAutoResponse(message)) return;

  await handleInteraction(message);
}

module.exports = { handleMessage };
