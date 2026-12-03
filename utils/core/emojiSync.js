const fs = require('fs');
const path = require('path');
const axios = require('axios');
const logger = require('./logger');
const emojis = require('../../data/emojis');

const EMOJIS_FILE_PATH = path.resolve(__dirname, '..', '..', 'data', 'emojis.js');
const CUSTOM_EMOJI_REGEX = /<(a?):([a-zA-Z0-9_]+):(\d+)>/g;

function updateObjectInPlace(obj, tokenMap) {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (typeof val === 'string') {
      if (tokenMap.has(val)) {
        obj[key] = tokenMap.get(val);
      }
    } else if (val && typeof val === 'object') {
      updateObjectInPlace(val, tokenMap);
    }
  }
}

async function syncApplicationEmojis(client) {
  try {
    if (!client || !client.application) {
      logger.warn('EMOJI_SYNC', 'Skipped: client.application is not available.');
      return;
    }
    await client.application.fetch().catch(() => {});
    if (!client.application.emojis) {
      logger.warn('EMOJI_SYNC', 'Skipped: client.application.emojis is not supported in this discord.js version.');
      return;
    }

    const rawFile = fs.readFileSync(EMOJIS_FILE_PATH, 'utf8');
    const uniqueTokens = new Map();
    let match;
    while ((match = CUSTOM_EMOJI_REGEX.exec(rawFile)) !== null) {
      const [fullToken, aFlag, name, id] = match;
      if (!uniqueTokens.has(fullToken)) {
        uniqueTokens.set(fullToken, { animated: aFlag === 'a', name, id });
      }
    }

    if (uniqueTokens.size === 0) return;

    const appEmojis = await client.application.emojis.fetch();
    const pendingEntries = [];
    const immediateReplacements = new Map();

    for (const [oldToken, meta] of uniqueTokens.entries()) {
      if (appEmojis.has(meta.id)) continue;

      const byName = appEmojis.find(e => e.name === meta.name && Boolean(e.animated) === meta.animated);
      if (byName) {
        const newToken = `<${byName.animated ? 'a' : ''}:${byName.name}:${byName.id}>`;
        if (newToken !== oldToken) immediateReplacements.set(oldToken, newToken);
        continue;
      }

      pendingEntries.push([oldToken, meta]);
    }

    let currentFile = rawFile;
    let totalSynced = 0;
    let uploadedCount = 0;

    const flushReplacements = (replacements) => {
      if (replacements.size === 0) return;
      for (const [oldToken, newToken] of replacements.entries()) {
        currentFile = currentFile.split(oldToken).join(newToken);
      }
      fs.writeFileSync(EMOJIS_FILE_PATH, currentFile, 'utf8');
      updateObjectInPlace(emojis, replacements);
      totalSynced += replacements.size;
    };

    flushReplacements(immediateReplacements);

    if (pendingEntries.length > 0) {
      logger.info('EMOJI_SYNC', `Uploading ${pendingEntries.length} missing application emojis...`);
      const BATCH_SIZE = 5;
      for (let i = 0; i < pendingEntries.length; i += BATCH_SIZE) {
        const batch = pendingEntries.slice(i, i + BATCH_SIZE);
        const batchReplacements = new Map();
        await Promise.all(batch.map(async ([oldToken, meta]) => {
          const ext = meta.animated ? 'gif' : 'png';
          const cdnUrl = `https://cdn.discordapp.com/emojis/${meta.id}.${ext}?size=128&quality=lossless`;
          try {
            const res = await axios.get(cdnUrl, { responseType: 'arraybuffer', timeout: 10000 });
            const buffer = Buffer.from(res.data);
            const created = await client.application.emojis.create({
              attachment: buffer,
              name: meta.name,
            });
            const newToken = `<${created.animated ? 'a' : ''}:${created.name}:${created.id}>`;
            batchReplacements.set(oldToken, newToken);
            uploadedCount++;
          } catch (err) {
            logger.warn('EMOJI_SYNC', `Failed to sync emoji "${meta.name}" (${meta.id}): ${err.message}`);
          }
        }));
        flushReplacements(batchReplacements);
      }
    }

    if (totalSynced > 0) {
      logger.info('EMOJI_SYNC', `Synced ${totalSynced} application emojis (${uploadedCount} newly uploaded) and updated data/emojis.js without restart.`);
    }
  } catch (err) {
    logger.warn('EMOJI_SYNC', `Application emoji sync skipped: ${err.message}`);
  }
}

module.exports = { syncApplicationEmojis };

