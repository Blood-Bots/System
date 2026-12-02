const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const ms = require("ms");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

function parseTime(input) {
  if (!input) return null;
  const str = input.trim().toLowerCase();

  if (["off", "0", "disable", "stop", "0s"].includes(str)) {
    return 0;
  }

  if (/^\d+$/.test(str)) {
    return parseInt(str, 10);
  }

  try {
    const parsedMs = ms(str);
    if (parsedMs !== undefined && !isNaN(parsedMs)) {
      return Math.floor(parsedMs / 1000);
    }
  } catch (err) {
    return null;
  }

  return null;
}

module.exports = {
  name: "slowmode",
  aliases: ["slowmod", "sm"],
  description: "Set slowmode for the channel (e.g. 5s, 1m, 1h, 6h, or off)",
  args: true,
  usage: "<time|off> [channel]",
  permissions: [PermissionFlagsBits.ManageChannels],
  execute: async (client, message, args) => {
    if (!message.guild) return;

    if (!hasCommandAccess(message.member, "slowmode") && !hasCommandAccess(message.member, "slowmod")) {
      return;
    }

    const timeArg = args[0];
    const targetChannel = message.mentions.channels.first() || message.channel;

    const seconds = parseTime(timeArg);

    if (seconds === null || seconds < 0 || seconds > 21600) {
      return message.reply(
        `${emojis.error} ${t("moderation.slowmode_invalid", getBotLang(configProvider))}`
      );
    }

    if (!targetChannel || !targetChannel.setRateLimitPerUser) {
      return message.reply(
        `${emojis.error} ${t("moderation.slowmode_error", getBotLang(configProvider))}`
      );
    }

    try {
      const lang = getBotLang(configProvider);
      await targetChannel.setRateLimitPerUser(seconds);

      if (seconds === 0) {
        return message.reply(
          `${emojis.success} ${t("moderation.slowmode_disabled", lang, { channel: targetChannel.toString() })}`
        );
      }

      return message.reply(
        `${emojis.success} ${t("moderation.slowmode_set", lang, { channel: targetChannel.toString(), seconds })}`
      );
    } catch (error) {
      console.error("Error setting slowmode in prefix command:", error);
      return message.reply(
        `${emojis.error} ${t("moderation.slowmode_error", getBotLang(configProvider))}`
      );
    }
  },
};
