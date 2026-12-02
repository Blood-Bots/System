const { t, getBotLang } = require('../core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage, registerFont } = require('canvas');
const { loadCardBackground, drawCover } = require('./cardBackground');
const root = path.join(__dirname, '..', '..');

const fontCandidates = [
    path.join(root, 'assets', 'Fonts', 'NotoSansArabic-Bold.ttf'),
    path.join(root, 'assets', 'Fonts', 'NotoSansArabic-Bold.ttf'),
];
const resolvedFont = fontCandidates.find(p => fs.existsSync(p));
if (resolvedFont) {
    try { registerFont(resolvedFont, { family: 'NotoArabic' }); } catch { }
}
function dateText(value) {
    if (!value) return t('ui_utils.card_unknown', getBotLang(_cpI18n));
    return new Date(value).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
}
function rounded(ctx, x, y, width, height, radius = 28) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
}
function panel(ctx, x, y, width, height, fill = '#050505') {
    rounded(ctx, x, y, width, height, 28);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#454545';
    ctx.lineWidth = 3;
    ctx.stroke();
}
function text(ctx, value, x, y, size = 30, color = '#ffffff') {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px NotoArabic, Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(value || ''), x, y);
}
async function renderInfoCard(type, data) {
    const width = 2028;
    const height = 1014;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const background = await loadCardBackground();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
    if (background) {
        drawCover(ctx, background, width, height);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
        ctx.fillRect(0, 0, width, height);
    }
    if (data.blank) {
        text(ctx, data.username || 'User', width / 2, 390, 42);
        text(ctx, data.status || 'OFFLINE', width / 2, 470, 30, '#f4b942');
        text(ctx, data.message || t('ui_utils.card_no_badge', getBotLang(_cpI18n)), width / 2, 610, 42);
        return canvas.toBuffer('image/png');
    }
    const title = type === 'nitro' ? t('ui_utils.card_title_nitro', getBotLang(_cpI18n)) : t('ui_utils.card_title_boost', getBotLang(_cpI18n));
    text(ctx, title, width / 2, 72, 44);
    panel(ctx, 55, 125, 490, 820, 'rgba(5, 5, 5, 0.88)');
    panel(ctx, 575, 125, 1398, 820, 'rgba(5, 5, 5, 0.88)');
    ctx.save();
    ctx.beginPath();
    ctx.arc(300, 270, 125, 0, Math.PI * 2);
    ctx.fillStyle = '#111111';
    ctx.fill();
    ctx.restore();
    if (data.avatarUrl) {
        try {
            const avatar = await loadImage(data.avatarUrl);
            ctx.save();
            ctx.beginPath();
            ctx.arc(300, 270, 120, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(avatar, 180, 150, 240, 240);
            ctx.restore();
        } catch { }
    }
    text(ctx, data.username || 'User', 300, 455, 36);
    text(ctx, data.status || 'OFFLINE', 300, 515, 30, '#f4b942');
    text(ctx, data.currentLabel || t('ui_utils.nitro_curr_badge', getBotLang(_cpI18n)), 300, 690, 30);
    text(ctx, data.currentValue || '', 300, 755, 30);
    text(ctx, data.nextLabel || t('ui_utils.nitro_next_badge', getBotLang(_cpI18n)), 1700, 810, 30);
    text(ctx, data.nextValue || '', 1700, 875, 30);
    text(ctx, data.totalLabel || t('ui_utils.card_total_dur', getBotLang(_cpI18n)), 900, 205, 30);
    text(ctx, data.totalValue || '', 900, 270, 32);
    text(ctx, data.dateLabel || t('ui_utils.card_sub_date', getBotLang(_cpI18n)), 1620, 205, 30);
    text(ctx, data.dateValue || '', 1620, 270, 32);
    text(ctx, data.progressLabel || t('ui_utils.card_progress', getBotLang(_cpI18n)), 1270, 410, 34);
    text(ctx, data.remainingText || '', 1270, 475, 30);
    text(ctx, `${data.percent || 0}%`, 1270, 595, 30, '#ffe45c');
    ctx.fillStyle = '#292929';
    rounded(ctx, 850, 650, 800, 25, 12);
    ctx.fill();
    ctx.fillStyle = '#f5d34d';
    rounded(ctx, 850, 650, Math.max(12, 800 * Math.min(1, Math.max(0, (data.percent || 0) / 100))), 25, 12);
    ctx.fill();
    const count = type === 'nitro' ? 8 : 9;
    const drawBadge = async (level, centerX, y) => {
        if (level === undefined || level === null) return;
        const index = Math.max(0, Math.min(count - 1, Number(level) || 0));
        const prefix = type === 'nitro' ? 'Nitro' : 'Boost';
        const folder = type === 'nitro' ? 'nitros' : 'booster';
        const fileLevel = Math.max(1, Math.min(count, index + 1));
        const spriteCandidates = [
            path.join(root, 'assets', folder, `${prefix}${fileLevel}.png`),
            path.join(root, 'assets', folder, `${prefix}${fileLevel}.png`),
        ];
        const spritePath = spriteCandidates.find(p => fs.existsSync(p)) || spriteCandidates[0];
        const sprite = await loadImage(spritePath);
        const sourceWidth = sprite.width / count;
        const sourceY = type === 'nitro' ? 12 : 0;
        const sourceHeight = type === 'nitro' ? 48 : 62;
        const inset = 0;
        const cropWidth = sourceWidth - inset * 2;
        if (type === 'boost') {
            const targetWidth = 120;
            const targetHeight = 100;
            ctx.drawImage(sprite, index * sourceWidth, sourceY, sourceWidth, sourceHeight, centerX - targetWidth / 2, y, targetWidth, targetHeight);
            return;
        }
        const alphaCanvas = createCanvas(cropWidth, sourceHeight);
        const alphaContext = alphaCanvas.getContext('2d');
        alphaContext.drawImage(sprite, index * sourceWidth + inset, sourceY, cropWidth, sourceHeight, 0, 0, cropWidth, sourceHeight);
        const pixels = alphaContext.getImageData(0, 0, cropWidth, sourceHeight).data;
        let minX = cropWidth, minY = sourceHeight, maxX = -1, maxY = -1;
        for (let py = 0; py < sourceHeight; py++) {
            for (let px = 0; px < cropWidth; px++) {
                if (pixels[(py * cropWidth + px) * 4 + 3] > 8) {
                    minX = Math.min(minX, px);
                    minY = Math.min(minY, py);
                    maxX = Math.max(maxX, px);
                    maxY = Math.max(maxY, py);
                }
            }
        }
        if (maxX < 0) return;
        const badgeWidth = maxX - minX + 1;
        const badgeHeight = maxY - minY + 1;
        const targetSize = 140;
        const scale = targetSize / Math.max(badgeWidth, badgeHeight);
        const targetWidth = badgeWidth * scale;
        const targetHeight = badgeHeight * scale;
        ctx.drawImage(alphaCanvas, minX, minY, badgeWidth, badgeHeight, centerX - targetWidth / 2, y + (100 - targetHeight) / 2, targetWidth, targetHeight);
    };
    ctx.save();
    rounded(ctx, 575, 125, 1398, 820, 28);
    ctx.clip();
    await drawBadge(data.currentLevel, 760, 600);
    await drawBadge(data.nextLevel, 1740, 600);
    ctx.restore();
    return canvas.toBuffer('image/png');
}
module.exports = { renderInfoCard, dateText };
