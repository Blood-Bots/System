const { t, getBotLang } = require('../core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const { ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
const emojis = require('../../data/emojis');
const fetch = require('node-fetch');
const { renderInfoCard, dateText } = require('./infoCardRenderer');
const { getTargetPresenceStatus } = require('./presenceUtils');
const { addMonths, completedMonths } = require('./dateUtils');

function parseUniversalDate(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;

  let earnedMonths = 0;
  const earnedMatch = rawText.match(/Earned\s+([^\.]+)\./i);
  let cleaned = rawText;
  
  if (earnedMatch) {
    cleaned = earnedMatch[1].trim();
    const monthsMatch = rawText.match(/(\d+)\s+months?/i);
    const yearsMatch = rawText.match(/(\d+)\s+years?/i);
    if (monthsMatch) earnedMonths = parseInt(monthsMatch[1]);
    if (yearsMatch) earnedMonths += parseInt(yearsMatch[1]) * 12;
  } else {
    cleaned = rawText.replace(/Server boosting since|Boosting since|Subscriber since|Earned/gi, '').trim();
  }

  let finalDate = null;
  const isoMatch = cleaned.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z?)/);
  if (isoMatch) {
    const d = new Date(isoMatch[1]);
    if (!isNaN(d.getTime())) finalDate = d;
  }
  
  if (!finalDate) {
    let match = cleaned.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})(?:\s+at\s+(\d{1,2}):(\d{2})\s*(AM|PM))?/i);
    if (match) {
      const [_, monthName, day, year, hour, minute, ampm] = match;
      const d = new Date(`${monthName} ${day}, ${year} UTC`);
      if (!isNaN(d.getTime())) {
        if (hour && minute && ampm) {
          let hour24 = parseInt(hour);
          if (ampm.toUpperCase() === 'PM' && hour24 !== 12) hour24 += 12;
          if (ampm.toUpperCase() === 'AM' && hour24 === 12) hour24 = 0;
          d.setUTCHours(hour24, parseInt(minute), 0, 0);
        } else d.setUTCHours(12, 0, 0, 0);
        finalDate = d;
      }
    }
  }

  if (!finalDate) {
    let match = cleaned.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})\s+(\d{4})(?:\s+at\s+(\d{1,2}):(\d{2})\s*(AM|PM))?/i);
    if (match) {
      const [_, monthName, day, year, hour, minute, ampm] = match;
      const d = new Date(`${monthName} ${day}, ${year} UTC`);
      if (!isNaN(d.getTime())) {
        if (hour && minute && ampm) {
          let hour24 = parseInt(hour);
          if (ampm.toUpperCase() === 'PM' && hour24 !== 12) hour24 += 12;
          if (ampm.toUpperCase() === 'AM' && hour24 === 12) hour24 = 0;
          d.setUTCHours(hour24, parseInt(minute), 0, 0);
        } else d.setUTCHours(12, 0, 0, 0);
        finalDate = d;
      }
    }
  }

  if (!finalDate) {
    let match = cleaned.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})(?:\s+at\s+(\d{1,2}):(\d{2})\s*(AM|PM))?/i);
    if (match) {
      const [_, day, monthName, year, hour, minute, ampm] = match;
      const d = new Date(`${monthName} ${day}, ${year} UTC`);
      if (!isNaN(d.getTime())) {
        if (hour && minute && ampm) {
          let hour24 = parseInt(hour);
          if (ampm.toUpperCase() === 'PM' && hour24 !== 12) hour24 += 12;
          if (ampm.toUpperCase() === 'AM' && hour24 === 12) hour24 = 0;
          d.setUTCHours(hour24, parseInt(minute), 0, 0);
        } else d.setUTCHours(12, 0, 0, 0);
        finalDate = d;
      }
    }
  }

  if (!finalDate) {
    let match = cleaned.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?!T)/);
    if (match) {
      const [_, y, m, d] = match;
      const date = new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T12:00:00Z`);
      if (!isNaN(date.getTime())) finalDate = date;
    }
  }

  if (!finalDate) {
    let match = cleaned.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (match) {
      const [_, m, d, y] = match;
      const year = y.length === 2 ? '20' + y : y;
      const date = new Date(`${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T12:00:00Z`);
      if (!isNaN(date.getTime())) finalDate = date;
    }
  }

  if (finalDate && earnedMonths > 0 && !rawText.includes("Subscriber since")) {
    finalDate.setUTCMonth(finalDate.getUTCMonth() - earnedMonths);
  }

  return finalDate;
}

const badgeLevels = [
  { name: 'Bronze', label: 'Bronze', threshold: 1, emoji: emojis.nitroTiers.bronze },
  { name: 'Silver', label: 'Silver', threshold: 3, emoji: emojis.nitroTiers.silver },
  { name: 'Gold', label: 'Gold', threshold: 6, emoji: emojis.nitroTiers.gold },
  { name: 'Platinum', label: 'Platinum', threshold: 12, emoji: emojis.nitroTiers.platinum },
  { name: 'Diamond', label: 'Diamond', threshold: 24, emoji: emojis.nitroTiers.diamond },
  { name: 'Emerald', label: 'Emerald', threshold: 36, emoji: emojis.nitroTiers.emerald },
  { name: 'Ruby', label: 'Ruby', threshold: 60, emoji: emojis.nitroTiers.ruby },
  { name: 'Opal', label: 'Opal', threshold: 72, emoji: emojis.nitroTiers.opal },
];

async function buildNitroDashboard(client, userMention, guild) {
  if (!userMention) {
    return { error: t('ui_utils.nitro_not_found', getBotLang(_cpI18n)) };
  }
  
  if (guild && userMention.id !== (guild.members.me?.user?.id || '0')) {
    const member = guild.members.cache.get(userMention.id);
    if (!member) {
      return { error: t('ui_utils.nitro_not_in_guild', getBotLang(_cpI18n)) };
    }
  }
    
  let nitroStart = null;
  let nitroBadge = null;
  const selfbotToken = process.env.SELFBOT_TOKEN;
  let apiFetchFailed = false;
  let profileData = null;

  if (selfbotToken) {
    try {
      const userId = userMention.id;
      const headers = {
        'Authorization': selfbotToken,
        'Accept': '*/*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        'X-Super-Properties': 'eyJvcyI6IldpbmRvd3MiLCJicm93c2VyIjoiQ2hyb21lIiwiZGV2aWNlIjoiIiwic3lzdGVtX2xvY2FsZSI6ImVuLVVTIiwiYnJvd3Nlcl91c2VyX2FnZW50IjoiTW96aWxsYS81LjAgKFdpbmRvd3MgTlQgMTAuMDsgV2luNjQ7IHg2NCkgQXBwbGVXZWJLaXQvNTM3LjM2IChLSFRNTCwgbGlrZSBHZWNrbykgQ2hyb21lLzEyMC4wLjAuMCBTYWZhcmkvNTM3LjM2IiwiYnJvd3Nlcl92ZXJzaW9uIjoiMTIwLjAuMC4wIiwib3NfdmVyc2lvbiI6IjEwIn0='
      };

      const guildParam = guild ? `&guild_id=${guild.id}` : '';
      const profileResponse = await fetch(`https://discord.com/api/v9/users/${userId}/profile?with_mutual_guilds=false&with_mutual_friends_count=false${guildParam}`, {
        method: 'GET',
        headers
      }).catch(() => null);

      if (profileResponse && profileResponse.ok) {
        profileData = await profileResponse.json();
      } else {
        console.error('[Nitro] API fetch failed:', profileResponse ? `${profileResponse.status} ${await profileResponse.text()}` : 'No response');
        apiFetchFailed = true;
      }

      if (profileData) {
        const badges = profileData.user?.badges || profileData.badges || [];
        nitroBadge = badges.find(b => b.id?.includes("premium") || b.id?.includes("nitro"));
        
        const since = profileData.premium_since || profileData.premium_guild_since;
        
        if (since) {
          nitroStart = new Date(since);
        } else if (nitroBadge) {
          const rawText = `${nitroBadge.description || ''} ${nitroBadge.tooltip || ''} ${nitroBadge.title || ''}`;
          nitroStart = parseUniversalDate(rawText);
        }
      }
    } catch (error) {
      console.error('[Nitro] Fetch error:', error);
      apiFetchFailed = true;
    }
  } else {
    apiFetchFailed = true;
  }
  
  if (!nitroBadge) {
    const member = guild?.members.cache.get(userMention.id);
    if (!member) {
      return { error: t('ui_utils.nitro_not_in_guild', getBotLang(_cpI18n)) };
    }
    
    const flagsBitfield = profileData?.user?.flags || profileData?.user?.public_flags || userMention.flags?.bitfield || 0;
    const hasEarlySupporter = (flagsBitfield & 512) !== 0;
    const hasActiveDev = (flagsBitfield & 4194304) !== 0;

    const userFlags = userMention.flags?.toArray() || [];
    const hasNitro = hasEarlySupporter || 
                hasActiveDev ||
                userFlags.includes('PremiumEarlySupporter') || 
                userFlags.includes('ActiveDeveloper') ||
                member.premiumSince !== null;
    
    if (!hasNitro && !member.premiumSince) {
      if (apiFetchFailed) {
        return { error: t('ui_utils.nitro_api_err', getBotLang(_cpI18n)) };
      } else {
        return { error: t('ui_utils.nitro_no_nitro', getBotLang(_cpI18n), { emoji: emojis.sadNoNitro }) };
      }
    }
    
    if (member.premiumSince) {
      nitroStart = new Date(member.premiumSince);
    }
  }

  if (!nitroStart || isNaN(nitroStart.getTime())) {
    if (apiFetchFailed) {
      return { error: t('ui_utils.nitro_api_err', getBotLang(_cpI18n)) };
    } else {
      return { error: t('ui_utils.nitro_no_nitro', getBotLang(_cpI18n), { emoji: emojis.sadNoNitro }) };
    }
  }

  const now = new Date();
  
  const actualDiffMonths = completedMonths(nitroStart, now);

  const currentLevelIndex = badgeLevels.reduce(
    (index, level, levelIndex) => actualDiffMonths >= level.threshold ? levelIndex : index,
    0
  );
  const currentLevel = badgeLevels[currentLevelIndex];
  const nextLevel = badgeLevels[currentLevelIndex + 1] || null;

  const monthsSoFar = actualDiffMonths;
  const notReached = badgeLevels.filter(b => b.threshold > monthsSoFar).slice(0, 3);

  const nextLevelIndex = nextLevel ? currentLevelIndex + 1 : currentLevelIndex;
  const nextTarget = nextLevel ? addMonths(nitroStart, nextLevel.threshold) : null;
  const previousTarget = addMonths(nitroStart, currentLevel.threshold);
  const percent = nextTarget ? Math.min(100, Math.max(0, Math.floor(((now - previousTarget) / Math.max(1, nextTarget - previousTarget)) * 100))) : 100;
  const remainingDays = nextTarget ? Math.max(0, Math.ceil((nextTarget - now) / 86400000)) : 0;
  const member = guild?.members.cache.get(userMention.id);
  const avatarUrl = userMention.displayAvatarURL({ extension: 'png', size: 256 });
  const status = getTargetPresenceStatus(client, guild, userMention.id);
  const buffer = await renderInfoCard('nitro', {
    username: member?.user?.username || userMention.username || userMention.id,
    status,
    currentLabel: t('ui_utils.nitro_curr_badge', getBotLang(_cpI18n)),
    currentValue: t('ui_utils.nitro_level_n', getBotLang(_cpI18n), { level: currentLevelIndex + 1 }),
    nextLabel: t('ui_utils.nitro_next_badge', getBotLang(_cpI18n)),
    nextValue: t('ui_utils.nitro_level_n', getBotLang(_cpI18n), { level: nextLevelIndex + 1 }),
    currentLevel: currentLevelIndex,
    nextLevel: nextLevelIndex,
    dateValue: dateText(nitroStart),
    totalValue: t('ui_utils.nitro_months', getBotLang(_cpI18n), { months: actualDiffMonths }),
    remainingText: nextLevel ? t('ui_utils.nitro_upgrade_in', getBotLang(_cpI18n), { days: remainingDays }) : t('ui_utils.nitro_max_level', getBotLang(_cpI18n)),
    percent,
    avatarUrl
  });
  return { content: '', components: [], nitroStart, buffer };
}

module.exports = {
  parseUniversalDate,
  badgeLevels,
  buildNitroDashboard
};
