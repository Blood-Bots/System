const { t, getBotLang } = require('../core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const path = require('path');
const { createCanvas, loadImage, registerFont } = require('canvas');
const { getTopUsers } = require('../../systems/core/statsSystem');
const { getLastDailyReset, getLastWeeklyReset } = require('../../systems/core/stats/statsTimeUtils');

try {
  registerFont('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', { family: 'LeaderboardSans' });
} catch {}

const WIDTH = 1290;
const HEIGHT = 1800;
const COLORS = {
  text: '#f7f7fb',
  muted: '#b9b8c9',
  line: 'rgba(220, 220, 245, 0.28)',
  accent: '#aeb7ff',
  accentBg: 'rgba(91, 101, 202, 0.42)',
};

function cover(ctx, image, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function fitText(ctx, value, maxWidth, startSize, minSize = 22) {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `bold ${size}px LeaderboardSans, DejaVu Sans, Arial`;
    if (ctx.measureText(value).width <= maxWidth) return size;
    size -= 1;
  }
  return size;
}

function periodInfo(period) {
  if (period === 'daily') return { title: 'TODAY', label: t('ui_utils.lb_today', getBotLang(_cpI18n)), field: 'daily' };
  if (period === 'yesterday') {
    const isEn = getBotLang(_cpI18n) === 'en';
    return { title: 'YESTERDAY', label: isEn ? 'Yesterday' : 'أمس', field: 'lastDaily' };
  }
  if (period === 'weekly') return { title: 'THIS WEEK', label: t('ui_utils.lb_week', getBotLang(_cpI18n)), field: 'weekly' };
  if (period === 'monthly') return { title: 'THIS MONTH', label: t('ui_utils.lb_month', getBotLang(_cpI18n)), field: 'monthly' };
  return { title: 'ALL TIME', label: t('ui_utils.lb_all', getBotLang(_cpI18n)), field: 'total' };
}

async function resolveUsers(guild, rows) {
  return Promise.all(rows.map(async row => {
    const member = guild.members.cache.get(row.userId);
    if (member?.user?.bot) return null;
    let user = member?.user;
    if (!user) user = await guild.client.users.fetch(row.userId).catch(() => null);
    if (user?.bot) return null;
    return { ...row, name: member?.displayName || user?.globalName || user?.username || row.userId };
  }));
}

async function renderLeaderboardImage({ guild, period = 'daily', title = null }) {
  const info = periodInfo(period);
  const raw = await getTopUsers(guild.id, 'messages', info.field, 30);
  const resolved = (await resolveUsers(guild, raw)).filter(Boolean).slice(0, 10);
  const totalMessages = resolved.reduce((sum, row) => sum + Number(row.messages?.[info.field] || 0), 0);
  const bannerUrl = guild.bannerURL({ extension: 'png', size: 2048 });
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#17152b';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (bannerUrl) {
    try {
      const banner = await loadImage(bannerUrl);
      cover(ctx, banner, WIDTH, HEIGHT);
    } catch {}
  }
  const overlay = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  overlay.addColorStop(0, 'rgba(9, 8, 24, 0.66)');
  overlay.addColorStop(0.42, 'rgba(20, 19, 46, 0.90)');
  overlay.addColorStop(1, 'rgba(14, 13, 33, 0.97)');
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const panelX = 42;
  const panelY = 58;
  const panelW = WIDTH - 84;
  const panelH = HEIGHT - 116;
  roundedRect(ctx, panelX, panelY, panelW, panelH, 30);
  ctx.fillStyle = 'rgba(32, 31, 61, 0.80)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 220, 255, 0.20)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 42px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(title || `TOP TEXT - ${info.title}`, 92, 142);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '24px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(`${guild.name}  •  ${info.label}`, 94, 191);

  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(92, 235);
  ctx.lineTo(WIDTH - 92, 235);
  ctx.stroke();

  const rowStart = 280;
  const rowHeight = 125;
  const maxNameWidth = WIDTH - 520;
  resolved.forEach((row, index) => {
    const y = rowStart + index * rowHeight;
    const value = Number(row.messages?.[info.field] || 0).toLocaleString('en-US');
    ctx.strokeStyle = COLORS.line;
    ctx.beginPath();
    ctx.moveTo(92, y + 82);
    ctx.lineTo(WIDTH - 92, y + 82);
    ctx.stroke();

    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 28px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(`✦ | #${index + 1}`, 105, y + 38);

    const nameSize = fitText(ctx, row.name, maxNameWidth, 30, 20);
    ctx.font = `bold ${nameSize}px LeaderboardSans, DejaVu Sans, Arial`;
    const nameX = 310;
    const nameWidth = ctx.measureText(row.name).width;
    roundedRect(ctx, nameX - 10, y + 7, nameWidth + 20, nameSize + 18, 10);
    ctx.fillStyle = COLORS.accentBg;
    ctx.fill();
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(row.name, nameX, y + 38);

    ctx.fillStyle = COLORS.text;
    ctx.font = '26px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(`- Messages:`, Math.min(nameX + nameWidth + 28, WIDTH - 370), y + 38);
    ctx.font = 'bold 30px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(value, WIDTH - 180, y + 38);
  });

  const summaryY = rowStart + 10 * rowHeight + 40;
  roundedRect(ctx, 92, summaryY, WIDTH - 184, 180, 22);
  ctx.fillStyle = 'rgba(7, 7, 17, 0.68)';
  ctx.fill();
  ctx.fillStyle = COLORS.muted;
  ctx.font = '24px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText('TOTAL MESSAGES', 125, summaryY + 55);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 42px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(Number(totalMessages).toLocaleString('en-US'), 125, summaryY + 112);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '24px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(`${resolved.length} members shown`, 760, summaryY + 84);

  ctx.strokeStyle = COLORS.line;
  ctx.beginPath();
  ctx.moveTo(92, HEIGHT - 180);
  ctx.lineTo(WIDTH - 92, HEIGHT - 180);
  ctx.stroke();
  ctx.fillStyle = COLORS.muted;
  ctx.font = '24px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(`Page 1 of 1  •  ${info.label}`, 92, HEIGHT - 120);
  ctx.textAlign = 'right';
  ctx.fillText('Server Statistics', WIDTH - 92, HEIGHT - 120);

  return canvas.toBuffer('image/png');
}

function drawStateLine(ctx, values, x, y, width, height, color, maxValue) {
  if (!values.length) return;
  ctx.beginPath();
  values.forEach((value, index) => {
    const px = x + (index / Math.max(1, values.length - 1)) * width;
    const py = y + height - (Number(value || 0) / Math.max(1, maxValue)) * height;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
}

async function renderStateImage({ guild, period = 'daily' }) {
  const GuildAnalytics = require('../../models/guild/GuildAnalytics');
  const UserStats = require('../../models/users/UserStats');
  const currentGuild = await guild.fetch().catch(() => guild);
  const currentGuildId = String(currentGuild?.id || '').trim();
  if (!/^\d{17,20}$/.test(currentGuildId)) throw new Error('Invalid current guild id');
  const info = periodInfo(period);
  const now = new Date();
  const { getAnalyticDay } = require('./analyticsHelper');
  let analyticsQuery;
  if (period === 'yesterday') {
    const todayReset = new Date(getLastDailyReset(now));
    const yesterdayStart = new Date(todayReset.getTime() - 24 * 60 * 60 * 1000);
    analyticsQuery = {
      guildId: currentGuildId,
      date: { $gte: getAnalyticDay(yesterdayStart), $lt: getAnalyticDay(todayReset) },
    };
  } else {
    const since = period === 'daily' ? new Date(getLastDailyReset(now)) : period === 'weekly' ? new Date(getLastWeeklyReset(now)) : new Date(0);
    const analyticsSince = period === 'total' ? new Date(0) : getAnalyticDay(since);
    analyticsQuery = { guildId: currentGuildId, date: { $gte: analyticsSince } };
  }
  const [analytics, stats] = await Promise.all([
    GuildAnalytics.find(analyticsQuery).sort({ date: 1 }).read('primary').lean().exec(),
    UserStats.find({ guildId: currentGuildId }).select({ [`messages.${info.field}`]: 1, [`voice.${info.field}`]: 1 }).read('primary').lean().exec(),
  ]);
  const sums = analytics.reduce((acc, row) => {
    acc.joins += Number(row.joins || 0);
    acc.messages += Number(row.messages || 0);
    acc.leaves += Number(row.leaves || 0);
    acc.voice += Number(row.voiceMinutes || 0);
    return acc;
  }, { joins: 0, messages: 0, leaves: 0, voice: 0 });
  const statsMessages = stats.reduce((sum, row) => sum + Number(row.messages?.[info.field] || 0), 0);
  sums.messages = statsMessages;
  const bannerUrl = currentGuild.bannerURL({ extension: 'png', size: 2048 });
  const width = 2000;
  const height = 1160;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090a0e';
  ctx.fillRect(0, 0, width, height);
  if (bannerUrl) {
    try {
      const banner = await loadImage(bannerUrl);
      cover(ctx, banner, width, height);
    } catch {}
  }
  ctx.fillStyle = 'rgba(7, 8, 12, 0.83)';
  ctx.fillRect(0, 0, width, height);
  roundedRect(ctx, 18, 18, width - 36, height - 36, 28);
  ctx.strokeStyle = 'rgba(220, 220, 245, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 34px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(currentGuild.name, width - 165, 78);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '24px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(t('ui_utils.lb_srv_stats', getBotLang(_cpI18n), { period: info.label }), width - 165, 119);

  const cards = [
    [t('ui_utils.lb_members', getBotLang(_cpI18n)), currentGuild.memberCount || 0, '#39d4a0'],
    [t('ui_utils.lb_messages', getBotLang(_cpI18n)), sums.messages, '#c8c8d0'],
    [t('ui_utils.lb_leaves', getBotLang(_cpI18n)), sums.leaves, '#f07191'],
    [t('ui_utils.lb_joins', getBotLang(_cpI18n)), sums.joins, '#38aee9'],
  ];
  cards.forEach(([label, value, color], index) => {
    const x = 68 + index * 470;
    roundedRect(ctx, x, 175, 430, 210, 22);
    ctx.fillStyle = 'rgba(19, 20, 27, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 220, 245, 0.20)';
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 25px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(label, x + 390, 225);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 44px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(Number(value).toLocaleString('en-US'), x + 390, 290);
    ctx.fillStyle = color;
    ctx.font = '22px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(t('ui_utils.lb_vs_prev', getBotLang(_cpI18n)), x + 390, 350);
  });

  roundedRect(ctx, 68, 425, width - 136, 660, 26);
  ctx.fillStyle = 'rgba(18, 19, 25, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 220, 245, 0.18)';
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(t('ui_utils.lb_srv_activity', getBotLang(_cpI18n)), width - 110, 485);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '21px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(t('ui_utils.lb_chart_sub', getBotLang(_cpI18n)), width - 110, 525);

  const series = [
    { values: analytics.map(row => row.messages), color: '#c8c8d0' },
    { values: analytics.map(row => row.joins), color: '#39d4a0' },
    { values: analytics.map(row => row.leaves), color: '#f07191' },
  ];
  const chartValues = series.flatMap(item => item.values);
  const chartMax = Math.max(...chartValues, 1);
  const chartX = 170;
  const chartY = 580;
  const chartW = 1660;
  const chartH = 360;
  for (let i = 0; i <= 4; i += 1) {
    const y = chartY + (chartH / 4) * i;
    ctx.strokeStyle = 'rgba(220, 220, 245, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, y);
    ctx.lineTo(chartX + chartW, y);
    ctx.stroke();
  }
  series.forEach(item => drawStateLine(ctx, item.values, chartX, chartY, chartW, chartH, item.color, chartMax));
  ctx.fillStyle = COLORS.muted;
  ctx.font = '20px LeaderboardSans, DejaVu Sans, Arial';
  ctx.textAlign = 'left';
  ctx.fillText(info.label, chartX, chartY + chartH + 45);
  ctx.textAlign = 'center';
  [t('ui_utils.lb_messages', getBotLang(_cpI18n)), t('ui_utils.lb_joins', getBotLang(_cpI18n)), t('ui_utils.lb_leaves', getBotLang(_cpI18n))].forEach((label, index) => {
    const x = 760 + index * 300;
    ctx.fillStyle = series[index].color;
    ctx.beginPath();
    ctx.arc(x - 70, chartY + chartH + 40, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.fillText(label, x, chartY + chartH + 45);
  });
  return canvas.toBuffer('image/png');
}

const activityImageCache = new Map();
const ACTIVITY_CACHE_TTL = 3 * 60 * 1000; // 3 minutes cache

async function renderActivityImage({ guild, metric = 'messages' }) {
  const GuildAnalytics = require('../../models/guild/GuildAnalytics');
  const UserStats = require('../../models/users/UserStats');
  const currentGuild = guild;
  const currentGuildId = String(guild?.id || '').trim();
  if (!/^\d{17,20}$/.test(currentGuildId)) throw new Error('Invalid current guild id');

  const cacheKey = `${currentGuildId}:${metric}`;
  const cached = activityImageCache.get(cacheKey);
  if (cached && (Date.now() - cached.time < ACTIVITY_CACHE_TTL)) {
    return cached.buffer;
  }

  const start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [analytics, [sumResult]] = await Promise.all([
    GuildAnalytics.find({ guildId: currentGuildId, date: { $gte: start } }).sort({ date: 1 }).read('primary').lean().exec(),
    UserStats.aggregate([
      { $match: { guildId: currentGuildId } },
      {
        $group: {
          _id: null,
          messageTotal: { $sum: "$messages.daily" },
          yesterdayTotal: { $sum: "$messages.lastDaily" },
          voiceDaily: { $sum: "$voice.daily" },
          voiceYesterday: { $sum: "$voice.lastDaily" }
        }
      }
    ]),
  ]);

  const analyticsMap = new Map(analytics.map(row => [new Date(row.date).toISOString().slice(0, 10), row]));
  const messageTotal = sumResult?.messageTotal || 0;
  const yesterdayTotal = sumResult?.yesterdayTotal || 0;
  const voiceHours = (sumResult?.voiceDaily || 0) / 3600000;
  const yesterdayVoiceHours = (sumResult?.voiceYesterday || 0) / 3600000;
  const messagePoints = [];
  const voicePoints = [];
  const labels = [];
  for (let index = 29; index >= 0; index -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - index);
    const key = date.toISOString().slice(0, 10);
    const row = analyticsMap.get(key);
    labels.push(`${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`);
    messagePoints.push(Number(row?.messages || 0));
    voicePoints.push(Number(row?.voiceMinutes || 0));
  }
  if (messagePoints.every(value => value === 0)) messagePoints[messagePoints.length - 1] = messageTotal;
  if (voicePoints.every(value => value === 0)) voicePoints[voicePoints.length - 1] = voiceHours;
  const peakMessages = Math.max(...messagePoints, 0);
  const activeDays = messagePoints.filter(value => value > 0).length;
  const averageMessages = messagePoints.length ? Math.round(messagePoints.reduce((sum, value) => sum + value, 0) / messagePoints.length) : 0;
  const changePercent = yesterdayTotal > 0 ? Math.round(((messageTotal - yesterdayTotal) / yesterdayTotal) * 100) : 0;
  const voicePeakMinutes = Math.max(...voicePoints, 0);
  const voiceAverageMinutes = voicePoints.length ? Math.round(voicePoints.reduce((sum, value) => sum + value, 0) / voicePoints.length) : 0;
  const voiceActiveDays = voicePoints.filter(value => value > 0).length;
  const voiceChangePercent = yesterdayVoiceHours > 0 ? Math.round(((voiceHours - yesterdayVoiceHours) / yesterdayVoiceHours) * 100) : 0;
  const isVoice = metric === 'voice';
  const activityPoints = isVoice ? voicePoints : messagePoints;
  const activityToday = isVoice ? voiceHours : messageTotal;
  const activityYesterday = isVoice ? yesterdayVoiceHours : yesterdayTotal;
  const activityAverage = isVoice ? voiceAverageMinutes / 60 : averageMessages;
  const activityPeak = isVoice ? voicePeakMinutes / 60 : peakMessages;
  const activityDays = isVoice ? voiceActiveDays : activeDays;
  const activityChange = isVoice ? voiceChangePercent : changePercent;
  const activityPeakIndex = Math.max(0, activityPoints.indexOf(Math.max(...activityPoints, 0)));
  const peakIndex = Math.max(0, messagePoints.indexOf(peakMessages));
  const width = 1760;
  const height = 820;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, '#11132b');
  background.addColorStop(0.5, '#17152e');
  background.addColorStop(1, '#090a14');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const bannerUrl = currentGuild.bannerURL({ extension: 'png', size: 2048 });
  if (bannerUrl) {
    try {
      const banner = await loadImage(bannerUrl);
      cover(ctx, banner, width, height);
      ctx.fillStyle = 'rgba(7, 8, 20, 0.78)';
      ctx.fillRect(0, 0, width, height);
    } catch {}
  }
  ctx.fillStyle = 'rgba(104, 92, 255, 0.14)';
  ctx.beginPath();
  ctx.arc(1450, 80, 300, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(42, 211, 177, 0.08)';
  ctx.beginPath();
  ctx.arc(180, 740, 260, 0, Math.PI * 2);
  ctx.fill();
  roundedRect(ctx, 22, 22, width - 44, height - 44, 30);
  ctx.fillStyle = 'rgba(13, 15, 29, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 228, 255, 0.20)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 38px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(isVoice ? t('ui_utils.lb_voice_act', getBotLang(_cpI18n)) : t('ui_utils.lb_msg_act', getBotLang(_cpI18n)), width - 105, 70);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '24px LeaderboardSans, DejaVu Sans, Arial';
  ctx.fillText(t('ui_utils.lb_last_30', getBotLang(_cpI18n), { guild: currentGuild.name }), width - 105, 112);
  const cards = [
    [isVoice ? t('ui_utils.lb_voice_today', getBotLang(_cpI18n)) : t('ui_utils.lb_msg_today', getBotLang(_cpI18n)), activityToday, '#aeb7ff'],
    [isVoice ? t('ui_utils.lb_avg_hours', getBotLang(_cpI18n)) : t('ui_utils.lb_avg_daily', getBotLang(_cpI18n)), activityAverage, '#42d6b2'],
    [isVoice ? t('ui_utils.lb_peak_hours', getBotLang(_cpI18n)) : t('ui_utils.lb_peak_day', getBotLang(_cpI18n)), activityPeak, '#f7b955'],
    [t('ui_utils.lb_active_days', getBotLang(_cpI18n)), activityDays, '#ef7fa8'],
  ];
  cards.forEach(([label, value, color], index) => {
    const x = 58 + index * 415;
    roundedRect(ctx, x, 155, 390, 130, 20);
    ctx.fillStyle = 'rgba(28, 30, 58, 0.88)';
    ctx.fill();
    ctx.strokeStyle = `${color}66`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 30, 190, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 20px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(label, x + 350, 190);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 36px LeaderboardSans, DejaVu Sans, Arial';
    ctx.fillText(isVoice && index < 4 ? `${Number(value).toFixed(1)}h` : Number(value).toLocaleString('en-US'), x + 350, 245);
  });
  const chartX = 120;
  const chartY = 325;
  const chartW = width - 240;
  const chartH = 325;
  const maxMessage = Math.max(...activityPoints, 1);
  const maxVoice = Math.max(...voicePoints, 1);
  for (let index = 0; index <= 4; index += 1) {
    const y = chartY + (chartH / 4) * index;
    ctx.setLineDash([5, 9]);
    ctx.strokeStyle = 'rgba(220, 220, 245, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, y);
    ctx.lineTo(chartX + chartW, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const drawCurve = (points, maxValue, color, fill) => {
    const linePoints = points.map((value, index) => ({
      x: chartX + (index / Math.max(1, points.length - 1)) * chartW,
      y: chartY + chartH - (Number(value || 0) / maxValue) * chartH,
    }));
    const gradient = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
    gradient.addColorStop(0, fill);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.beginPath();
    ctx.moveTo(linePoints[0].x, chartY + chartH);
    linePoints.forEach((point, index) => {
      if (index === 0) ctx.lineTo(point.x, point.y);
      else {
        const previous = linePoints[index - 1];
        const middleX = (previous.x + point.x) / 2;
        ctx.quadraticCurveTo(middleX, previous.y, point.x, point.y);
      }
    });
    ctx.lineTo(linePoints[linePoints.length - 1].x, chartY + chartH);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.beginPath();
    linePoints.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else {
        const previous = linePoints[index - 1];
        const middleX = (previous.x + point.x) / 2;
        ctx.quadraticCurveTo(middleX, previous.y, point.x, point.y);
      }
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    return linePoints;
  };
  const messageLine = drawCurve(activityPoints, maxMessage, isVoice ? '#42d6b2' : '#c9ceff', isVoice ? 'rgba(66, 214, 178, 0.28)' : 'rgba(174, 183, 255, 0.35)');
  if (!isVoice) drawCurve(voicePoints, maxVoice, '#42d6b2', 'rgba(66, 214, 178, 0.18)');
  messageLine.forEach((point, index) => {
    if (index % 5 !== 0 && index !== messageLine.length - 1) return;
    ctx.fillStyle = '#f5f6ff';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isVoice ? '#42d6b2' : '#aeb7ff';
    ctx.lineWidth = 3;
    ctx.stroke();
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.muted;
  ctx.font = '18px LeaderboardSans, DejaVu Sans, Arial';
  labels.forEach((label, index) => {
    if (index % 5 === 0 || index === labels.length - 1) {
      const x = chartX + (index / Math.max(1, labels.length - 1)) * chartW;
      ctx.fillText(label, x, chartY + chartH + 34);
    }
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = isVoice ? '#42d6b2' : '#c9ceff';
  ctx.beginPath();
  ctx.arc(140, 750, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.fillText(isVoice ? t('ui_utils.lb_voice', getBotLang(_cpI18n)) : t('ui_utils.lb_messages', getBotLang(_cpI18n)), 160, 750);
  if (!isVoice) {
    ctx.fillStyle = '#42d6b2';
    ctx.beginPath();
    ctx.arc(300, 750, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.fillText(t('ui_utils.lb_sound', getBotLang(_cpI18n)), 320, 750);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(`${isVoice ? 'أعلى يوم فويس' : 'أعلى يوم'}: ${labels[isVoice ? activityPeakIndex : peakIndex]}  •  ${isVoice ? `إجمالي ${voiceHours.toFixed(1)}h` : `إجمالي الصوت: ${voiceHours.toFixed(1)}h`}`, width - 105, 750);
  const buffer = canvas.toBuffer('image/png');
  activityImageCache.set(cacheKey, { time: Date.now(), buffer });
  return buffer;
}

module.exports = { renderLeaderboardImage, renderStateImage, renderActivityImage, periodInfo };
