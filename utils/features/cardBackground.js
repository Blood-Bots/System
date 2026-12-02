const fs = require('fs');
const path = require('path');
const { loadImage } = require('canvas');

const root = path.join(__dirname, '..', '..');
const primaryBackgroundPath = path.join(root, 'assets', 'info_background.png');
const fallbackBackgroundPath = path.join(root, 'assets', 'info_background.png');
const backgroundPath = fs.existsSync(primaryBackgroundPath) ? primaryBackgroundPath : fallbackBackgroundPath;

async function loadCardBackground() {
    if (!fs.existsSync(backgroundPath)) return null;
    try {
        return await loadImage(backgroundPath);
    } catch {
        return null;
    }
}

function drawCover(ctx, image, width, height) {
    if (!image?.width || !image?.height) return;
    const scale = Math.max(width / image.width, height / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

async function saveCardBackground(buffer) {
    const image = await loadImage(buffer);
    if (!image.width || !image.height) throw new Error('الصورة غير صالحة');
    const temporaryPath = `${backgroundPath}.tmp`;
    fs.writeFileSync(temporaryPath, buffer);
    fs.renameSync(temporaryPath, backgroundPath);
}

module.exports = { backgroundPath, loadCardBackground, drawCover, saveCardBackground };
