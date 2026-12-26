const path = require("path");
const fs = require("fs");
const Alias = require('../models/users/Alias');
const configProvider = require('../systems/core/configProvider');
const emojis = require("../data/emojis");
const logger = require('../utils/core/logger');
const { checkCommandUsageLimit, recordCommandUsage } = require('../systems/moderation/commandUsageLimit');

let aliasCache = {};

async function loadAliases() {
  try {
    const guildId = configProvider.get("GUILD_ID");
    if (!guildId) {
      return;
    }
    const allAliases = await Alias.find({ guildId });
    aliasCache = {};
    for (const doc of allAliases) {
      aliasCache[doc.commandName] = doc.aliases;
    }
  } catch (error) {
    logger.error("ALIASES", "Error loading aliases", error);
  }
}

function findCommandFromAlias(text) {
  const textLower = text.toLowerCase().trim();

  let bestMatch = null;
  let bestLength = 0;

  for (const [commandName, aliasList] of Object.entries(aliasCache)) {
    if (commandName === textLower) {
      return { commandName, aliasLength: commandName.split(/\s+/).length };
    }

    if (aliasList && Array.isArray(aliasList)) {
      for (const alias of aliasList) {
        const aliasLower = alias.toLowerCase().trim();
        const aliasWords = aliasLower.split(/\s+/);
        const aliasLength = aliasWords.length;

        const textWords = textLower.split(/\s+/);
        if (textWords.length >= aliasLength) {
          const textStart = textWords.slice(0, aliasLength).join(" ");
          if (textStart === aliasLower) {
            if (aliasLength > bestLength) {
              bestMatch = { commandName, aliasLength };
              bestLength = aliasLength;
            }
          }
        }
      }
    }
  }

  return bestMatch;
}

const commandCache = new Map();

function scanCommands(baseDir) {
  const cache = new Map();
  if (!fs.existsSync(baseDir)) return cache;

  try {
    const entries = fs.readdirSync(baseDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith(".js")) {
        const commandName = entry.name.slice(0, -3).toLowerCase();
        cache.set(commandName, path.join(baseDir, entry.name));
      } else if (entry.isDirectory()) {
        const subDir = path.join(baseDir, entry.name);
        const subEntries = fs.readdirSync(subDir, { withFileTypes: true });
        for (const subEntry of subEntries) {
          if (subEntry.isFile() && subEntry.name.endsWith(".js")) {
            const commandName = subEntry.name.slice(0, -3).toLowerCase();
            cache.set(commandName, path.join(subDir, subEntry.name));
          }
        }
      }
    }
  } catch (error) {
    logger.error("COMMAND CACHE", `Error scanning directory ${baseDir}`, error);
  }
  return cache;
}

async function findCommandFile(commandName, baseDir) {
  if (!commandCache.has(baseDir)) {
    commandCache.set(baseDir, scanCommands(baseDir));
  }
  const cache = commandCache.get(baseDir);
  return cache.get(commandName.toLowerCase()) || null;
}


function hasMemberRole(member, roleIds) {
  if (!member || !roleIds || roleIds.length === 0) return false;
  if (Array.isArray(member.roles)) {
    return roleIds.some(id => member.roles.includes(id));
  }
  const cache = member.roles?.cache;
  if (!cache) return false;
  return roleIds.some(id => cache.has(id));
}

function checkCommandPermissions(member, channel, commandName) {
  if (!member || !channel) return true;

  const guild = member.guild;
  const ownerIds = configProvider.getArray("OWNER_ID") || [];
  if (ownerIds.includes(member.id) || (guild && member.id === guild.ownerId)) {
    return true;
  }

  const botOwners = configProvider.getArray("BOT_OWNERS") || [];
  if (botOwners.includes(member.id)) {
    return true;
  }

  if (member.permissions && member.permissions.has("Administrator")) {
    return true;
  }

  const configKey = `CMD_CONFIG_${commandName.toLowerCase()}`;
  const config = configProvider.get(configKey);
  if (!config) return true;

  const { disabledRoles = [], enabledRoles = [], disabledChannels = [], enabledChannels = [] } = config;

  if (disabledChannels.length > 0 && disabledChannels.includes(channel.id)) {
    return false;
  }
  if (enabledChannels.length > 0 && !enabledChannels.includes(channel.id)) {
    return false;
  }

  if (disabledRoles.length > 0 && hasMemberRole(member, disabledRoles)) {
    return false;
  }
  if (enabledRoles.length > 0 && !hasMemberRole(member, enabledRoles)) {
    return false;
  }

  return true;
}

async function handlePrefixCommand(client, message, prefix) {
  const rawArgs = message.content.slice(prefix.length).trim().split(/\s+/);
  const args = rawArgs.map(arg => 
    arg.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
       .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  );
  const name = (args.shift() || "").toLowerCase();
  if (!name) return;

  try {
    const disabledCommands = configProvider.get("DISABLED_COMMANDS") || [];
    if (disabledCommands.includes(name)) {
      return;
    }

    if (!checkCommandPermissions(message.member, message.channel, name)) {
      return;
    }

    const usageCheck = await checkCommandUsageLimit(message.member, name);
    if (!usageCheck.allowed) {
      await message.reply(
        `${emojis.error} لقد استهلكت الحد اليومي لاستخدام أمر **${usageCheck.commandName}** (**${usageCheck.used}/${usageCheck.limit}**).`
      ).catch(() => {});
      return;
    }



    const cmdConfig = configProvider.get(`CMD_CONFIG_${name}`) || {};

    const originalReply = message.reply.bind(message);
    message.reply = async (options) => {
      try {
        const replyMsg = await originalReply(options);
        if (replyMsg && cmdConfig.autoDeleteReply) {
          const duration = (cmdConfig.autoDeleteReplyDuration || 5) * 1000;
          setTimeout(() => {
            replyMsg.delete().catch(() => {});
          }, duration);
        }
        return replyMsg;
      } catch (err) {
        if (err.code === 50035 || err.code === 10008 || err.code === "ChannelNotCached" || err.message?.includes("UNKNOWN_MESSAGE") || err.message?.includes("Unknown message") || err.rawError?.errors?.message_reference) {

          try {
            const channel = message.channel || await client.channels.fetch(message.channelId).catch(() => null);
            if (channel) {
              const replyMsg = await channel.send(options).catch(() => null);
              if (replyMsg && cmdConfig.autoDeleteReply) {
                const duration = (cmdConfig.autoDeleteReplyDuration || 5) * 1000;
                setTimeout(() => {
                  replyMsg.delete().catch(() => {});
                }, duration);
              }
              return replyMsg;
            }
          } catch (e) {
            return null;
          }
        }
        throw err;
      }
    };

    const prefixDir = path.join(__dirname, "..", "commands", "prefix");
    const prefixPath = await findCommandFile(name, prefixDir);

    if (prefixPath) {
      const cmd = require(prefixPath);
      await cmd.execute(client, message, args);
      if (args.length > 0 || name === "unbanall") {
        await recordCommandUsage(message.member, name);
      }

      const { logCommandUsage } = require('../utils/core/logger');
      logCommandUsage(client, {
        user: message.author,
        commandName: name,
        channelName: message.channel?.name || "Unknown",
        guildName: message.guild ? message.guild.name : "DM",
        args: args,
        type: "Prefix",
      });

      if (cmdConfig.autoDeleteInvocation) {
        message.delete().catch(() => {});
      }
      return;
    }

    const commandsDir = path.join(__dirname, "..", "commands");
    const cmdPath = await findCommandFile(name, commandsDir);

    if (!cmdPath) {
      return;
    }

    const cmd = require(cmdPath);
    if (cmd.execute) {
      await cmd.execute(client, message, args);
      if (args.length > 0 || name === "unbanall") {
        await recordCommandUsage(message.member, name);
      }

      const { logCommandUsage } = require('../utils/core/logger');
      logCommandUsage(client, {
        user: message.author,
        commandName: name,
        channelName: message.channel?.name || "Unknown",
        guildName: message.guild ? message.guild.name : "DM",
        args: args,
        type: "Prefix",
      });

      if (cmdConfig.autoDeleteInvocation) {
        message.delete().catch(() => {});
      }
    }
  } catch (err) {
    if (err.code === 50035 || err.code === 10008) return;
    logger.error("COMMAND HANDLER", "Error executing prefix command", err);
  }
}

async function handleAliasCommand(client, message) {
  const content = message.content.trim();
  if (!content) return false;

  const match = findCommandFromAlias(content);
  if (!match) return false;

  const { commandName, aliasLength } = match;

  try {
    const disabledCommands = configProvider.get("DISABLED_COMMANDS") || [];
    if (disabledCommands.includes(commandName)) {
      return true;
    }

    if (!checkCommandPermissions(message.member, message.channel, commandName)) {
      return true;
    }

    const usageCheck = await checkCommandUsageLimit(message.member, commandName);
    if (!usageCheck.allowed) {
      await message.reply(
        `${emojis.error} لقد استهلكت الحد اليومي لاستخدام أمر **${usageCheck.commandName}** (**${usageCheck.used}/${usageCheck.limit}**).`
      ).catch(() => {});
      return true;
    }



    const cmdConfig = configProvider.get(`CMD_CONFIG_${commandName}`) || {};

    const originalReply = message.reply.bind(message);
    message.reply = async (options) => {
      try {
        const replyMsg = await originalReply(options);
        if (replyMsg && cmdConfig.autoDeleteReply) {
          const duration = (cmdConfig.autoDeleteReplyDuration || 5) * 1000;
          setTimeout(() => {
            replyMsg.delete().catch(() => {});
          }, duration);
        }
        return replyMsg;
      } catch (err) {
        if (err.code === 50035 || err.code === 10008 || err.code === "ChannelNotCached" || err.message?.includes("UNKNOWN_MESSAGE") || err.message?.includes("Unknown message") || err.rawError?.errors?.message_reference) {

          try {
            const channel = message.channel || await client.channels.fetch(message.channelId).catch(() => null);
            if (channel) {
              const replyMsg = await channel.send(options).catch(() => null);
              if (replyMsg && cmdConfig.autoDeleteReply) {
                const duration = (cmdConfig.autoDeleteReplyDuration || 5) * 1000;
                setTimeout(() => {
                  replyMsg.delete().catch(() => {});
                }, duration);
              }
              return replyMsg;
            }
          } catch (e) {
            return null;
          }
        }
        throw err;
      }
    };

    const rawParts = content.split(/\s+/);
    const parts = rawParts.map(arg => 
      arg.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
         .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷٨٩'.indexOf(d))
    );
    const args = parts.slice(aliasLength);

    const prefixDir = path.join(__dirname, "..", "commands", "prefix");
    const prefixPath = await findCommandFile(commandName, prefixDir);

    if (prefixPath) {
      const cmd = require(prefixPath);
      await cmd.execute(client, message, args);
      if (args.length > 0 || commandName.toLowerCase() === "unbanall") {
        await recordCommandUsage(message.member, commandName);
      }

      const { logCommandUsage } = require('../utils/core/logger');
      logCommandUsage(client, {
        user: message.author,
        commandName: commandName,
        channelId: message.channelId,
        guildName: message.guild ? message.guild.name : "DM",
        args: args,
        type: "Alias",
      });

      if (cmdConfig.autoDeleteInvocation) {
        message.delete().catch(() => {});
      }
      return true;
    }

    const commandsDir = path.join(__dirname, "..", "commands");
    const cmdPath = await findCommandFile(commandName, commandsDir);

    if (cmdPath) {
      const cmd = require(cmdPath);
      if (cmd.execute) {
        await cmd.execute(client, message, args);
        if (args.length > 0 || commandName.toLowerCase() === "unbanall") {
          await recordCommandUsage(message.member, commandName);
        }

        const { logCommandUsage } = require('../utils/core/logger');
        logCommandUsage(client, {
          user: message.author,
          commandName: commandName,
          channelId: message.channelId,
          guildName: message.guild ? message.guild.name : "DM",
          args: args,
          type: "Alias",
        });

        if (cmdConfig.autoDeleteInvocation) {
          message.delete().catch(() => {});
        }
        return true;
      }
    }
  } catch (err) {
    if (err.code === 50035 || err.code === 10008) return true;
    logger.error("ALIAS COMMAND HANDLER", "Error executing alias command", err);
  }

  return false;
}

module.exports = {
  handlePrefixCommand,
  handleAliasCommand,
  findCommandFromAlias,
  findCommandFile,
  loadAliases,
  checkCommandPermissions,
};
