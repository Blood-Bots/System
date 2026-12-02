const configProvider = require('../../../systems/core/configProvider');
const { Canvas, loadImage, loadFont } = require("canvas-constructor/cairo");
const canvasLib = require("canvas");
const path = require("path");
const emojis = require("../../../data/emojis");
const fetch = require("node-fetch");
const logger = require('../../../utils/core/logger');
const { parseUniversalDate } = require('../../../utils/features/nitroUtils');
const { renderInfoCard, dateText } = require('../../../utils/features/infoCardRenderer');
const { getTargetPresenceStatus } = require('../../../utils/features/presenceUtils');
const { addMonths, completedMonths } = require('../../../utils/features/dateUtils');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function getUserInfo(client, message, args) {
  let userMention;
  if (message.mentions.users.first()) {
    userMention = message.mentions.users.first();
  } else if (args[0]) {
    if (/^\d+$/.test(args[0])) {
      try {
        userMention = await client.users.fetch(args[0]);
      } catch (error) {
        return null;
      }
    } else {
      if (message.guild) {
        const member = message.guild.members.cache.find(
          (m) =>
            m.user.username.toLowerCase().includes(args[0].toLowerCase()) ||
            m.user.globalName?.toLowerCase().includes(args[0].toLowerCase()) ||
            m.displayName.toLowerCase().includes(args[0].toLowerCase())
        );
        if (member) {
          userMention = member.user;
        }
      }
    }
  } else {
    userMention = message.author;
  }
  return userMention;
}
async function processBoostData(client, userMention, guild) {
  const lang = getBotLang(configProvider);
  if (!userMention) {
    return { error: t("general.user_not_found", lang) };
  }
  let member = guild?.members.cache.get(userMention.id);
  if (guild && userMention.id !== (guild.members.me?.user?.id || "0")) {
    member = await guild.members.fetch({ user: userMention.id, force: true }).catch(() => member);
    if (!member) {
      return { error: t("general.boost_not_in_guild", lang) };
    }
  }
  let boostStart = null;
  const selfbotToken = process.env.SELFBOT_TOKEN;
  let apiFetchFailed = false;
  let profileData = null;
  if (selfbotToken) {
    try {
      const userId = userMention.id;
      const headers = {
        "Authorization": selfbotToken,
        "Accept": "*/*",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
        "X-Super-Properties": "eyJvcyI6IldpbmRvd3MiLCJicm93c2VyIjoiQ2hyb21lIiwiZGV2aWNlIjoiIiwic3lzdGVtX2xvY2FsZSI6ImVuLVVTIiwiYnJvd3Nlcl91c2VyX2FnZW50IjoiTW96aWxsYS81LjAgKFdpbmRvd3MgTlQgMTAuMDsgV2luNjQ7IHg2NCkgQXBwbGVXZWJLaXQvNTM3LjM2IChLSFRNTCwgbGlrZSBHZWNrbykgQ2hyb21lLzEyMC4wLjAuMCBTYWZhcmkvNTM3LjM2IiwiYnJvd3Nlcl92ZXJzaW9uIjoiMTIwLjAuMC4wIiwib3NfdmVyc2lvbiI6IjEwIn0="
      };
      const guildParam = guild ? `&guild_id=${guild.id}` : '';
      const profileResponse = await fetch(`https://discord.com/api/v9/users/${userId}/profile?with_mutual_guilds=false&with_mutual_friends_count=false${guildParam}`, {
        method: "GET",
        headers
      }).catch(() => null);
      if (profileResponse && profileResponse.ok) {
        profileData = await profileResponse.json();
      } else {
        console.error('[Boost] API fetch failed:', profileResponse ? `${profileResponse.status} ${await profileResponse.text()}` : 'No response');
        apiFetchFailed = true;
      }
      if (profileData) {
        const badges = profileData.user?.badges || profileData.badges || [];
        const boostBadge = badges.find((b) =>
          b.id?.startsWith("guild_booster_lvl")
        );
        if (boostBadge) {
          const since =
            profileData.premium_guild_since ||
            profileData.user?.premium_guild_since ||
            profileData.premium_since ||
            profileData.user?.premium_since;

          if (since) {
            boostStart = new Date(since);
          } else {
            const description = boostBadge.description || "";
            boostStart = parseUniversalDate(description);

            if (!boostStart && profileData.premium_since) {
              boostStart = new Date(profileData.premium_since);
            }
          }
        }
      }
    } catch (error) {
      logger.error("BOOST", "Fetch error", error);
      apiFetchFailed = true;
    }
  } else {
    apiFetchFailed = true;
  }
  if (!boostStart && member) {
    const memberBoostDate = member.premiumSince || member.premiumSinceTimestamp;
    if (memberBoostDate) {
      const parsedMemberDate = new Date(memberBoostDate);
      if (!Number.isNaN(parsedMemberDate.getTime())) {
        boostStart = parsedMemberDate;
      }
    }
  }
  if (!boostStart) {
    if (apiFetchFailed) {
      return {
        error: t("general.boost_api_error", lang),
      };
    } else {
      return {
        error: t("general.boost_not_boosting", lang),
      };
    }
  }
  const now = new Date();
  const actualDiffMonths = completedMonths(boostStart, now);
  const levels = [
    { level: 1, months: 1 },
    { level: 2, months: 2 },
    { level: 3, months: 3 },
    { level: 4, months: 6 },
    { level: 5, months: 9 },
    { level: 6, months: 12 },
    { level: 7, months: 15 },
    { level: 8, months: 18 },
    { level: 9, months: 24 },
  ];
  const tiers = [
    {
      level: 9,
      label: "Level 9",
      emoji: emojis.boostLevels.level9,
      image: "assets/booster/Boost9.png",
    },
    {
      level: 8,
      label: "Level 8",
      emoji: emojis.boostLevels.level8,
      image: "assets/booster/Boost8.png",
    },
    {
      level: 7,
      label: "Level 7",
      emoji: emojis.boostLevels.level7,
      image: "assets/booster/Boost7.png",
    },
    {
      level: 6,
      label: "Level 6",
      emoji: emojis.boostLevels.level6,
      image: "assets/booster/Boost6.png",
    },
    {
      level: 5,
      label: "Level 5",
      emoji: emojis.boostLevels.level5,
      image: "assets/booster/Boost5.png",
    },
    {
      level: 4,
      label: "Level 4",
      emoji: emojis.boostLevels.level4,
      image: "assets/booster/Boost4.png",
    },
    {
      level: 3,
      label: "Level 3",
      emoji: emojis.boostLevels.level3,
      image: "assets/booster/Boost3.png",
    },
    {
      level: 2,
      label: "Level 2",
      emoji: emojis.boostLevels.level2,
      image: "assets/booster/Boost2.png",
    },
    {
      level: 1,
      label: "Level 1",
      emoji: emojis.boostLevels.level1,
      image: "assets/booster/Boost1.png",
    },
  ];
  let currentLevel = 1;
  for (let i = levels.length - 1; i >= 0; i--) {
    if (actualDiffMonths >= levels[i].months) {
      currentLevel = levels[i].level;
      break;
    }
  }
  const currentTier = tiers.find((t) => t.level === currentLevel);
  if (!currentTier) {
    return { error: t("general.boost_tier_not_found", lang, { level: currentLevel }) };
  }
  const next =
    currentLevel < 9 ? levels.find((l) => l.level === currentLevel + 1) : null;
  let formattedRemaining = `${emojis.celebration} Max Level`;
  let nextTarget = null;
  if (next) {
    nextTarget = addMonths(boostStart, next.months);
    const remainingMs = nextTarget - now;
    const totalMinutes = Math.floor(remainingMs / 60000);
    const years = Math.floor(totalMinutes / 525600);
    const months = Math.floor((totalMinutes % 525600) / 43800);
    const days = Math.floor((totalMinutes % 43800) / 1440);
    const hours = Math.floor((remainingMs / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((remainingMs / (1000 * 60)) % 60);
    const parts = [];
    if (years > 0) parts.push(`${years}${years === 1 ? "y" : "y"}`);
    if (months > 0) parts.push(`${months}${months === 1 ? "mo" : "mo"}`);
    if (days > 0) parts.push(`${days}${days === 1 ? "d" : "d"}`);
    if (hours > 0) parts.push(`${hours}${hours === 1 ? "h" : "h"}`);
    if (minutes > 0) parts.push(`${minutes}${minutes === 1 ? "m" : "m"}`);
    formattedRemaining = parts.length > 0 ? parts.join(" ") : "Soon";
  }
  const currentLevelIndex = currentLevel - 1;
  const nextLevelIndex = next ? next.level - 1 : currentLevelIndex;
  const previousTarget = addMonths(boostStart, levels[currentLevelIndex].months);
  const percent = nextTarget ? Math.min(100, Math.max(0, Math.floor(((now - previousTarget) / Math.max(1, nextTarget - previousTarget)) * 100))) : 100;
  const avatarUrl = userMention.displayAvatarURL({ extension: 'png', size: 256 });
  const status = getTargetPresenceStatus(client, guild, userMention.id);
  const buffer = await renderInfoCard('boost', {
    username: member?.user?.username || userMention.username || userMention.id,
    status,
    currentLabel: t("general.boost_card_current_label", lang),
    currentValue: t("general.boost_card_level_val", lang, { level: currentLevel }),
    nextLabel: t("general.boost_card_next_label", lang),
    nextValue: t("general.boost_card_level_val", lang, { level: nextLevelIndex + 1 }),
    currentLevel: currentLevelIndex,
    nextLevel: nextLevelIndex,
    dateValue: dateText(boostStart),
    totalValue: t("general.boost_card_months", lang, { months: actualDiffMonths }),
    remainingText: next ? t("general.boost_card_remaining", lang, { time: formattedRemaining }) : t("general.boost_card_max", lang),
    percent,
    avatarUrl
  });
  let boostMsg = `${t("general.boost_level", lang, { level: currentLevel, emoji: currentTier.emoji })}\n`;
  if (next) {
    const ts = Math.floor(nextTarget.getTime() / 1000);
    boostMsg += `${t("general.boost_next_upgrade", lang, { date: `<t:${ts}:f> (<t:${ts}:R>)` })}\n`;
    boostMsg += `${t("general.boost_remaining", lang, { time: formattedRemaining })}\n`;
  } else {
    boostMsg += `${t("general.boost_max", lang, { level: currentLevel })}\n`;
  }
  return { content: boostMsg, buffer };
}
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    const userMention = await getUserInfo(client, message, args);
    if (!userMention) {
      return message.reply(t("general.user_not_found", lang));
    }
    const result = await processBoostData(client, userMention, message.guild);
    if (result.error) {
      return message.reply(result.error);
    }
    await message.reply({
      content: result.content,
      files: [{ attachment: result.buffer, name: "boost-level.png" }],
    });
  } catch (error) {
    logger.error("BOOST", "Error in boost command", error);
    await message.reply(t("admin.cmd_error", lang));
  }
}
module.exports = { execute };
