const { createCanvas, loadImage, registerFont } = require("canvas");
const path = require("path");
const configProvider = require('../../systems/core/configProvider');

const imageCache = new Map();
const CACHE_LIMIT = 500;

async function getCachedImage(url) {
  if (!url) return null;
  if (imageCache.has(url)) {
    return imageCache.get(url);
  }
  const image = await loadImage(url);
  if (imageCache.size >= CACHE_LIMIT) {
    const keys = imageCache.keys();
    for (let i = 0; i < 100; i++) {
      imageCache.delete(keys.next().value);
    }
  }
  imageCache.set(url, image);
  return image;
}

function formatDurationShort(ms) {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor(ms / (1000 * 60 * 60));

  const parts = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (hours === 0 && minutes === 0) parts.push(`${seconds}s`);

  return parts.length > 0 ? parts.join(" ") : "0s";
}

async function generateIdCard(member, guild, stats) {
  const width = 800;
  const height = 400;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  let backgroundUrl = guild.bannerURL({ extension: "png", size: 1024 });
  if (!backgroundUrl) {
    backgroundUrl = member.user.displayAvatarURL({
      extension: "png",
      size: 1024,
    });
  }

  let avatarURL = null;
  try {
    avatarURL = member.user.displayAvatarURL({
      extension: "png",
      size: 512,
    });
  } catch (e) {}

  let background = null;
  let avatar = null;

  try {
    const [bgRes, avRes] = await Promise.allSettled([
      getCachedImage(backgroundUrl),
      getCachedImage(avatarURL)
    ]);
    if (bgRes.status === "fulfilled") background = bgRes.value;
    if (avRes.status === "fulfilled") avatar = avRes.value;
  } catch (e) {
    console.error("[ID CARD GENERATOR] Parallel load error:", e);
  }

  if (background) {
    ctx.drawImage(background, 0, 0, width, height);
  } else {
    ctx.fillStyle = "#2b2d31";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = "rgba(10, 20, 40, 0.75)";
  ctx.fillRect(0, 0, width, height);

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.1)");
  gradient.addColorStop(0.5, "rgba(255, 255, 255, 0.05)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const avatarSize = 140;
  const avatarX = 50;
  const avatarY = 50;

  if (avatar) {
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 30);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize);
    ctx.restore();
  }

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";

  ctx.font = "bold 38px Arial";
  ctx.fillText(member.displayName, 220, 90);

  const voiceChannel = member.voice?.channel;
  ctx.font = "16px Arial";
  if (voiceChannel) {
    drawSpeakerIcon(ctx, 220, 114, 16, "#00f2fe");
    ctx.fillStyle = "#00f2fe";
    ctx.fillText(`In Voice: ${voiceChannel.name}`, 244, 128);
  } else {
    drawSpeakerIcon(ctx, 220, 114, 16, "#888888");
    ctx.fillStyle = "#888888";
    ctx.fillText(`Not in voice`, 244, 128);
  }

  const chatLevel = Math.floor((stats?.messages?.total || 0) / 300);
  const voiceLevel = Math.floor((stats?.voice?.total || 0) / 5400000);

  ctx.font = "bold 16px Arial";
  
  drawChatIcon(ctx, 220, 146, 16, "#ffa600");
  ctx.fillStyle = "#ffa600";
  ctx.fillText(`Chat Level: ${chatLevel}`, 244, 160);

  drawVoiceIcon(ctx, 390, 146, 16, "#ffa600");
  ctx.fillStyle = "#ffa600";
  ctx.fillText(`Voice Level: ${voiceLevel}`, 414, 160);

  const startX = 220;
  const startY = 200;
  const barWidth = 530;
  const barHeight = 14;
  const gap = 48;

  function drawTubeBar(label, value, displayValue, max, yPos, colorStart = "#4facfe", colorEnd = "#00f2fe") {
    ctx.fillStyle = "#ffffff";
    ctx.font = "14px Arial";
    ctx.textAlign = "left";
    ctx.fillText(label, startX, yPos - 8);

    ctx.textAlign = "right";
    ctx.fillText(displayValue, startX + barWidth, yPos - 8);

    ctx.beginPath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    roundRect(ctx, startX, yPos, barWidth, barHeight, barHeight / 2);
    ctx.fill();

    const progress = Math.min(value / (max || 1), 1);
    if (progress > 0) {
      const fillWidth = Math.max(progress * barWidth, barHeight);

      ctx.beginPath();
      const barGrad = ctx.createLinearGradient(startX, yPos, startX + fillWidth, yPos);
      barGrad.addColorStop(0, colorStart);
      barGrad.addColorStop(1, colorEnd);
      ctx.fillStyle = barGrad;

      roundRect(ctx, startX, yPos, fillWidth, barHeight, barHeight / 2);
      ctx.fill();
    }
  }

  const dailyMsg = stats?.messages?.daily || 0;
  const weeklyMsg = stats?.messages?.weekly || 0;
  const dailyVoice = stats?.voice?.daily || 0;
  const weeklyVoice = stats?.voice?.weekly || 0;

  const maxDailyMsg = 200;
  const maxWeeklyMsg = 1000;
  const maxDailyVoice = 3600000 * 2;
  const maxWeeklyVoice = 3600000 * 10;

  drawTubeBar("Messages Today", dailyMsg, dailyMsg.toLocaleString('en-US'), maxDailyMsg, startY);
  drawTubeBar("Messages This Week", weeklyMsg, weeklyMsg.toLocaleString('en-US'), maxWeeklyMsg, startY + gap);
  drawTubeBar("Voice Today", dailyVoice, formatDurationShort(dailyVoice), maxDailyVoice, startY + gap * 2, "#f093fb", "#f5576c");
  drawTubeBar("Voice This Week", weeklyVoice, formatDurationShort(weeklyVoice), maxWeeklyVoice, startY + gap * 3, "#f093fb", "#f5576c");

  return new Promise((resolve, reject) => {
    canvas.toBuffer((err, buf) => {
      if (err) reject(err);
      else resolve(buf);
    }, 'image/png', { compressionLevel: 3 });
  });
}

function roundRect(ctx, x, y, width, height, radius) {
  if (width < 2 * radius) radius = width / 2;
  if (height < 2 * radius) radius = height / 2;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawChatIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  roundRect(ctx, x, y, size, size * 0.75, size * 0.15);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + size * 0.25, y + size * 0.75);
  ctx.lineTo(x + size * 0.12, y + size * 0.95);
  ctx.lineTo(x + size * 0.45, y + size * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawVoiceIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.08;
  ctx.lineCap = "round";

  ctx.beginPath();
  const capW = size * 0.38;
  const capH = size * 0.58;
  roundRect(ctx, x + (size - capW) / 2, y, capW, capH, capW / 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x + size / 2, y + size * 0.28, size * 0.34, 0, Math.PI, false);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + size / 2, y + size * 0.62);
  ctx.lineTo(x + size / 2, y + size * 0.86);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + size * 0.3, y + size * 0.86);
  ctx.lineTo(x + size * 0.7, y + size * 0.86);
  ctx.stroke();

  ctx.restore();
}

function drawSpeakerIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.08;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.3);
  ctx.lineTo(x + size * 0.28, y + size * 0.3);
  ctx.lineTo(x + size * 0.58, y + size * 0.08);
  ctx.lineTo(x + size * 0.58, y + size * 0.92);
  ctx.lineTo(x + size * 0.28, y + size * 0.7);
  ctx.lineTo(x, y + size * 0.7);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x + size * 0.42, y + size * 0.5, size * 0.32, -Math.PI * 0.25, Math.PI * 0.25, false);
  ctx.stroke();
  
  ctx.beginPath();
  ctx.arc(x + size * 0.42, y + size * 0.5, size * 0.52, -Math.PI * 0.25, Math.PI * 0.25, false);
  ctx.stroke();

  ctx.restore();
}

module.exports = { generateIdCard };
