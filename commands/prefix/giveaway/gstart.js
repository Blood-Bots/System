const { PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const Giveaway = require('../../../models/features/Giveaway');
const { endGiveaway, parseDuration, buildGiveawayDescription } = require('../../../utils/features/giveawayUtils');
const emojis = require("../../../data/emojis");
const logger = require('../../../utils/core/logger');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  name: "gstart",
  description: "بدء جيف اواي جديد مع دعم الشروط والمضاعفات (Start Giveaway)",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return;
    }
    const lang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";

    if (!args[0]) {
      return message.reply({
        content: `${emojis.error} ${t("giveaway.gstart_usage", lang, { prefix })}`
      });
    }

    const durationStr = args[0];
    const winnerCount = parseInt(args[1], 10);
    const duration = parseDuration(durationStr);

    if (!duration) {
      return message.reply(`${emojis.error} ${t("giveaway.gstart_invalid_duration", lang)}`);
    }
    if (!winnerCount || isNaN(winnerCount) || winnerCount < 1) {
      return message.reply(`${emojis.error} ${t("giveaway.gstart_invalid_winners", lang)}`);
    }

    const remainingArgs = args.slice(2);
    const requirements = {
      requiredRoleId: null,
      minMessages: 0,
      boosterOnly: false,
    };
    const multipliers = {
      boosterMultiplier: 1,
      roles: [],
    };

    const prizeWords = [];
    for (let i = 0; i < remainingArgs.length; i++) {
      const arg = remainingArgs[i];
      if (arg === '--boost' || arg === '--booster' || arg === '--booster-only') {
        requirements.boosterOnly = true;
      } else if (arg === '--role' && remainingArgs[i + 1]) {
        const rawRole = remainingArgs[++i];
        const match = rawRole.match(/^<@&?(\d+)>$/) || [null, rawRole];
        const roleId = match[1];
        if (message.guild.roles.cache.has(roleId)) {
          requirements.requiredRoleId = roleId;
        } else {
          const found = message.guild.roles.cache.find(r => r.name.toLowerCase() === rawRole.toLowerCase());
          if (found) requirements.requiredRoleId = found.id;
        }
      } else if ((arg === '--msgs' || arg === '--messages') && remainingArgs[i + 1]) {
        requirements.minMessages = parseInt(remainingArgs[++i], 10) || 0;
      } else if ((arg === '--mult' || arg === '--boost-mult') && remainingArgs[i + 1]) {
        multipliers.boosterMultiplier = Math.max(1, parseInt(remainingArgs[++i], 10) || 1);
      } else {
        prizeWords.push(arg);
      }
    }

    const prize = prizeWords.join(" ").trim();
    if (!prize) {
      return message.reply(`${emojis.error || "❗"} ${t("giveaway.gstart_no_prize", lang)}`);
    }

    if (duration < 10000) {
      return message.reply(
        `${emojis.error} ${t("giveaway.gstart_short_dur", lang)}`
      );
    }

    const MAX_DURATION = 62 * 24 * 60 * 60 * 1000; // شهرين
    if (duration > MAX_DURATION) {
      return message.reply(
        `${emojis.error} ${t("giveaway.gstart_max_dur", lang)}`
      );
    }

    const endTime = Date.now() + duration;

    const description = buildGiveawayDescription({
      hostId: message.author.id,
      endTime,
      winnerCount,
      requirements,
      multipliers,
      isEnded: false,
    });

    const embed = new EmbedBuilder()
      .setAuthor({
        name: prize,
        iconURL: message.guild.iconURL({ dynamic: true }),
      })
      .setDescription(description)
      .setColor("#3a4a68")
      .setFooter({ text: t("giveaway.gstart_footer", lang, { count: winnerCount }) })
      .setTimestamp(endTime);

    const giveawayMsg = await message.channel.send({
      content: `${emojis.party} ${t("giveaway.gstart_started", lang)} ${emojis.party}`,
      embeds: [embed],
    });

    await giveawayMsg.react(emojis.party);
    await message.delete().catch(() => {});

    await Giveaway.create({
      guildId: message.guildId,
      channelId: message.channelId,
      messageId: giveawayMsg.id,
      hostId: message.author.id,
      prize,
      winnerCount,
      endTime,
      ended: false,
      requirements,
      multipliers,
    });

    if (duration < 2147483647) {
      setTimeout(async () => {
        const g = await Giveaway.findOne({ messageId: giveawayMsg.id });
        if (g && !g.ended) {
          await endGiveaway(client, g, giveawayMsg.id);
        }
      }, duration);
    } else {
      logger.info("GIVEAWAY", `Giveaway ${giveawayMsg.id} scheduled for long duration (${duration}ms), relying on database check.`);
    }
  },
};
