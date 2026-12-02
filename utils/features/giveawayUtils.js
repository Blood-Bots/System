const { EmbedBuilder } = require("discord.js");
const ms = require("ms");
const Giveaway = require('../../models/features/Giveaway');
const UserStats = require('../../models/users/UserStats');
const emojis = require('../../data/emojis');
const configProvider = require('../../systems/core/configProvider');
const { t, getBotLang } = require('../core/i18n');

function parseDuration(str) {
  if (!str || typeof str !== 'string') return null;
  const cleaned = str.trim().toLowerCase();

  if (cleaned === 'شهرين') return 60 * 24 * 60 * 60 * 1000;
  if (cleaned === 'شهر') return 30 * 24 * 60 * 60 * 1000;
  if (cleaned === 'اسبوعين' || cleaned === 'أسبوعين') return 14 * 24 * 60 * 60 * 1000;
  if (cleaned === 'اسبوع' || cleaned === 'أسبوع') return 7 * 24 * 60 * 60 * 1000;
  if (cleaned === 'يومين') return 2 * 24 * 60 * 60 * 1000;
  if (cleaned === 'يوم') return 24 * 60 * 60 * 1000;

  const moMatch = cleaned.match(/^(\d+)\s*(mo|month|months|شهور|شهر)$/i);
  if (moMatch) {
    const val = parseInt(moMatch[1], 10);
    if (isNaN(val) || val <= 0) return null;
    return val * 30 * 24 * 60 * 60 * 1000;
  }

  try {
    const parsed = ms(cleaned);
    return (typeof parsed === 'number' && !isNaN(parsed) && parsed > 0) ? parsed : null;
  } catch (e) {
    return null;
  }
}

function buildGiveawayDescription({ hostId, endTime, requirements, multipliers, isEnded = false, winnersText = null }) {
  const lang = getBotLang(configProvider);
  const nowSec = Math.floor(Date.now() / 1000);
  const endSec = Math.floor(endTime / 1000);
  const lines = [
    `${emojis.host} ${t("giveaway.desc_hosted_by", lang, { hostId })}`,
    isEnded
      ? `${emojis.time} ${t("giveaway.desc_ended", lang, { ts: nowSec })}`
      : `${emojis.time} ${t("giveaway.desc_ends", lang, { ts: endSec })}`,
  ];

  if (isEnded && winnersText) {
    lines.push(`${emojis.winners} ${t("giveaway.desc_winners", lang, { winners: winnersText })}`);
  }

  const reqLines = [];
  if (requirements?.boosterOnly) {
    reqLines.push(t("giveaway.desc_req_booster", lang));
  }
  if (requirements?.requiredRoleId) {
    reqLines.push(t("giveaway.desc_req_role", lang, { roleId: requirements.requiredRoleId }));
  }
  if (requirements?.minMessages && requirements.minMessages > 0) {
    reqLines.push(t("giveaway.desc_req_msgs", lang, { count: Number(requirements.minMessages).toLocaleString() }));
  }

  if (reqLines.length > 0) {
    lines.push(``, `${emojis.pin} ${t("giveaway.desc_reqs_header", lang)}`, ...reqLines);
  }

  const multLines = [];
  if (multipliers?.boosterMultiplier && multipliers.boosterMultiplier > 1) {
    multLines.push(t("giveaway.desc_mult_booster", lang, { mult: multipliers.boosterMultiplier }));
  }
  if (Array.isArray(multipliers?.roles)) {
    for (const rm of multipliers.roles) {
      if (rm.roleId && rm.multiplier > 1) {
        multLines.push(t("giveaway.desc_mult_role", lang, { roleId: rm.roleId, mult: rm.multiplier }));
      }
    }
  }

  if (multLines.length > 0) {
    lines.push(``, t("giveaway.desc_mults_header", lang), ...multLines);
  }

  return lines.join("\n");
}

async function selectGiveawayWinners(guild, giveawayData, candidateUsers) {
  const req = giveawayData.requirements || {};
  const mult = giveawayData.multipliers || {};
  const boosterMultiplier = Number(mult.boosterMultiplier) || 1;
  const roleMultipliers = Array.isArray(mult.roles) ? mult.roles : [];

  const eligibleCandidates = [];

  for (const user of candidateUsers) {
    if (user.bot) continue;

    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member) continue;

    const isBooster = Boolean(member.premiumSince);
    if (req.boosterOnly && !isBooster) {
      continue;
    }

    if (req.requiredRoleId) {
      const cleanRoleId = String(req.requiredRoleId).trim();
      if (cleanRoleId && !member.roles.cache.has(cleanRoleId)) {
        continue;
      }
    }

    if (req.minMessages && req.minMessages > 0) {
      const userStat = await UserStats.findOne({ guildId: guild.id, userId: user.id }).lean().catch(() => null);
      const totalMessages = userStat?.messages?.total || 0;
      if (totalMessages < req.minMessages) {
        continue;
      }
    }

    let userMultiplier = 1;
    if (isBooster && boosterMultiplier > 1) {
      userMultiplier = Math.max(userMultiplier, boosterMultiplier);
    }

    for (const rm of roleMultipliers) {
      if (rm.roleId && member.roles.cache.has(rm.roleId)) {
        userMultiplier = Math.max(userMultiplier, Number(rm.multiplier) || 1);
      }
    }

    eligibleCandidates.push({
      user,
      id: user.id,
      multiplier: userMultiplier,
      isBooster,
    });
  }

  if (eligibleCandidates.length === 0) {
    return { winners: [], eligibleCount: 0 };
  }

  let pool = [];
  for (const candidate of eligibleCandidates) {
    for (let i = 0; i < candidate.multiplier; i++) {
      pool.push(candidate);
    }
  }

  const chosenWinners = [];
  const chosenIds = new Set();
  const targetWinners = Math.min(giveawayData.winnerCount || 1, eligibleCandidates.length);

  while (chosenWinners.length < targetWinners && pool.length > 0) {
    const randomIndex = Math.floor(Math.random() * pool.length);
    const selected = pool[randomIndex];
    if (!chosenIds.has(selected.id)) {
      chosenWinners.push(selected);
      chosenIds.add(selected.id);
      pool = pool.filter(entry => entry.id !== selected.id);
    }
  }

  return { winners: chosenWinners, eligibleCount: eligibleCandidates.length };
}

async function endGiveaway(client, g, messageId) {
  const activeGiveaway = await Giveaway.findOneAndUpdate(
    { messageId, ended: false },
    { ended: true }
  ).catch(() => null);

  if (!activeGiveaway) return false;

  const giveawayData = activeGiveaway;

  try {
    const guild = await client.guilds.fetch(giveawayData.guildId).catch(() => null);
    if (!guild) {
      console.error(`[GIVEAWAY] Guild ${giveawayData.guildId} not found (Bot kicked?).`);
      return false;
    }

    const channel = await guild.channels.fetch(giveawayData.channelId).catch(() => null);
    if (!channel) {
      console.error(`[GIVEAWAY] Channel ${giveawayData.channelId} not found.`);
      return false;
    }

    const message = await channel.messages.fetch(messageId).catch(() => null);
    if (!message) {
      return false;
    }

    const reaction = message.reactions.cache.find(
      (r) => r.users.cache.has(client.user.id) || r.me
    );

    let finalReaction = reaction;
    if (!reaction) {
      const customEmojiMatch = emojis.party.match(/:(\d+)>$/);
      const emojiId = customEmojiMatch ? customEmojiMatch[1] : emojis.party;
      const backupReaction = message.reactions.cache.get(emojiId);

      if (!backupReaction) {
        await channel.send(
          `${emojis.error} ${t("giveaway.end_cancelled_no_reaction", getBotLang(configProvider), { prize: giveawayData.prize })}`
        );
        return false;
      }
      finalReaction = backupReaction;
    }

    const users = await finalReaction.users.fetch();
    const validUsers = users.filter((u) => !u.bot);

    if (validUsers.size === 0) {
      await channel.send(`${emojis.error} ${t("giveaway.end_cancelled_no_users", getBotLang(configProvider), { prize: giveawayData.prize })}`);
      return false;
    }

    const { winners, eligibleCount } = await selectGiveawayWinners(guild, giveawayData, validUsers.values());

    if (winners.length === 0) {
      const lang = getBotLang(configProvider);
      const desc = buildGiveawayDescription({
        hostId: giveawayData.hostId,
        endTime: giveawayData.endTime,
        requirements: giveawayData.requirements,
        multipliers: giveawayData.multipliers,
        isEnded: true,
        winnersText: t("giveaway.end_no_eligible_short", lang),
      });

      const cancelEmbed = EmbedBuilder.from(message.embeds[0] || {})
        .setDescription(desc)
        .setColor("#ff4d4f");

      await message.edit({ embeds: [cancelEmbed] }).catch(() => {});
      await channel.send(
        `${emojis.error} ${t("giveaway.end_no_eligible", lang, { prize: giveawayData.prize })}`
      );
      return false;
    }

    const winnerIds = winners.map((w) => w.id);
    const winnersFormatted = winners.map((w) => {
      const extraTag = w.multiplier > 1 ? ` *(🚀 ${w.multiplier}x)*` : "";
      return `<@${w.id}>${extraTag}`;
    }).join(", ");

    const desc = buildGiveawayDescription({
      hostId: giveawayData.hostId,
      endTime: giveawayData.endTime,
      requirements: giveawayData.requirements,
      multipliers: giveawayData.multipliers,
      isEnded: true,
      winnersText: winnersFormatted,
    });

    const embed = EmbedBuilder.from(message.embeds[0] || {})
      .setDescription(desc)
      .setColor("#2f3136");

    await message.edit({ embeds: [embed] }).catch(() => {});
    await message.reply(
      `${emojis.party} ${t("giveaway.end_congrats", getBotLang(configProvider), { winners: winnersFormatted, prize: giveawayData.prize })}`
    );

    await Giveaway.findOneAndUpdate(
      { messageId },
      { winners: winnerIds }
    );
    return true;
  } catch (error) {
    console.error("[GIVEAWAY] Error ending giveaway:", error);
    return false;
  }
}

async function rerollGiveaway(client, messageId, winnerCountOverride = 1) {
  const giveaway = await Giveaway.findOne({ messageId });
  if (!giveaway) return { success: false, reason: "NOT_FOUND" };

  const guild = await client.guilds.fetch(giveaway.guildId).catch(() => null);
  if (!guild) return { success: false, reason: "GUILD_NOT_FOUND" };

  const channel = await guild.channels.fetch(giveaway.channelId).catch(() => null);
  if (!channel) return { success: false, reason: "CHANNEL_NOT_FOUND" };

  const message = await channel.messages.fetch(messageId).catch(() => null);
  if (!message) return { success: false, reason: "MESSAGE_NOT_FOUND" };

  const customEmojiMatch = emojis.party.match(/:(\d+)>$/);
  const emojiId = customEmojiMatch ? customEmojiMatch[1] : emojis.party;
  const reaction = message.reactions.cache.find(
    (r) => r.users.cache.has(client.user.id) || r.me
  ) || message.reactions.cache.get(emojiId);

  if (!reaction) return { success: false, reason: "NO_REACTION" };

  const users = await reaction.users.fetch();
  const validUsers = users.filter((u) => !u.bot);

  const prevWinners = new Set(giveaway.winners || []);
  let candidateUsers = validUsers.filter(u => !prevWinners.has(u.id));
  if (candidateUsers.size === 0) {
    candidateUsers = validUsers;
  }

  const tempGiveawayData = {
    ...giveaway.toObject(),
    winnerCount: winnerCountOverride || giveaway.winnerCount || 1,
  };

  const { winners, eligibleCount } = await selectGiveawayWinners(guild, tempGiveawayData, candidateUsers.values());

  if (winners.length === 0) {
    return { success: false, reason: "NO_ELIGIBLE", eligibleCount };
  }

  const winnerIds = winners.map(w => w.id);
  const winnersFormatted = winners.map(w => {
    const extraTag = w.multiplier > 1 ? ` *(🚀 ${w.multiplier}x)*` : "";
    return `<@${w.id}>${extraTag}`;
  }).join(", ");

  await Giveaway.updateOne(
    { messageId },
    { $set: { winners: winnerIds, ended: true } }
  );

  const desc = buildGiveawayDescription({
    hostId: giveaway.hostId,
    endTime: giveaway.endTime,
    requirements: giveaway.requirements,
    multipliers: giveaway.multipliers,
    isEnded: true,
    winnersText: winnersFormatted,
  });

  const embed = EmbedBuilder.from(message.embeds[0] || {})
    .setDescription(desc)
    .setColor("#2f3136");

  await message.edit({ embeds: [embed] }).catch(() => {});

  await message.reply(
    `${emojis.party} ${t("giveaway.reroll_congrats", getBotLang(configProvider), { winners: winnersFormatted, prize: giveaway.prize })}`
  );

  return { success: true, winners: winnerIds, winnersFormatted };
}

module.exports = {
  endGiveaway,
  rerollGiveaway,
  parseDuration,
  buildGiveawayDescription,
  selectGiveawayWinners,
};
