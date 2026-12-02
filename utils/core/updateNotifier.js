const axios = require('axios');
const { execSync } = require('child_process');
const path = require('path');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const configProvider = require('../../systems/core/configProvider');
const logger = require('./logger');
const { t, getBotLang } = require('./i18n');

const REPO_OWNER = 'Blood-Bots';
const REPO_NAME = 'System';
const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
const GITHUB_COMMIT_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/commits/main`;
const GITHUB_PKG_RAW = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/main/package.json`;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

let intervalHandle = null;
let lastNotifiedInMem = null;

function getLocalCommitSha() {
  try {
    return execSync('git rev-parse HEAD', {
      cwd: path.resolve(__dirname, '..', '..'),
      stdio: ['ignore', 'pipe', 'ignore']
    }).toString().trim();
  } catch {
    return null;
  }
}

function getLocalVersion() {
  try {
    const pkg = require('../../package.json');
    return pkg.version || '1.0.0';
  } catch {
    return '1.0.0';
  }
}

async function getOwnerIds(client) {
  const fromConfig = configProvider.getArray('OWNER_ID') || [];
  const fromEnv = (process.env.OWNER_ID || '').split(',').map(s => s.trim()).filter(Boolean);
  const ids = new Set([...fromConfig, ...fromEnv]);

  if (ids.size === 0) {
    const guildId = configProvider.get('GUILD_ID') || process.env.GUILD_ID;
    const guild = guildId ? client.guilds.cache.get(guildId) : null;
    if (guild && guild.ownerId) ids.add(guild.ownerId);
  }
  return [...ids];
}

async function checkForUpdates(client) {
  try {
    const localSha = getLocalCommitSha();
    let updateId = null;
    let summary = 'New update';
    let versionLabel = '';
    let targetUrl = REPO_URL;

    if (localSha) {
      const { data } = await axios.get(GITHUB_COMMIT_API, {
        timeout: 10000,
        headers: { 'User-Agent': 'Advanced-System-Bot-UpdateChecker' }
      });
      if (!data || !data.sha || data.sha === localSha) return;

      updateId = data.sha;
      summary = (data.commit?.message || 'New update').split('\n')[0].slice(0, 120);
      versionLabel = data.sha.slice(0, 7);
      targetUrl = data.html_url || REPO_URL;
    } else {
      const localVer = getLocalVersion();
      const { data } = await axios.get(GITHUB_PKG_RAW, {
        timeout: 10000,
        headers: { 'User-Agent': 'Advanced-System-Bot-UpdateChecker' }
      });
      const remoteVer = data && data.version ? String(data.version).trim() : null;
      if (!remoteVer || remoteVer === localVer) return;

      updateId = `v${remoteVer}`;
      summary = `Version ${remoteVer}`;
      versionLabel = remoteVer;
    }

    const lastSaved = configProvider.get('LAST_NOTIFIED_UPDATE_ID');
    if (updateId === lastNotifiedInMem || updateId === lastSaved) return;

    const ownerIds = await getOwnerIds(client);
    if (ownerIds.length === 0) return;

    const lang = getBotLang(configProvider);
    const embed = new EmbedBuilder()
      .setColor('#ff3c41')
      .setTitle(t('ui_utils.update_title', lang))
      .setDescription(t('ui_utils.update_desc', lang, { summary, version: versionLabel }))
      .setFooter({ text: t('ui_utils.update_footer', lang) })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel(t('ui_utils.update_btn', lang))
        .setStyle(ButtonStyle.Link)
        .setURL(targetUrl)
    );

    let sent = false;
    for (const ownerId of ownerIds) {
      try {
        const user = await client.users.fetch(ownerId).catch(() => null);
        if (user) {
          await user.send({ embeds: [embed], components: [row] });
          sent = true;
        }
      } catch (dmErr) {
        logger.warn('UPDATER', `Could not DM owner ${ownerId} about update:`, dmErr.message);
      }
    }

    if (sent) {
      lastNotifiedInMem = updateId;
      await configProvider.set('LAST_NOTIFIED_UPDATE_ID', updateId).catch(() => {});
      logger.info('UPDATER', `Notified bot owner(s) about new update (${versionLabel}).`);
    }
  } catch (err) {
    logger.warn('UPDATER', `Update check skipped: ${err.message}`);
  }
}

function startUpdateNotifier(client) {
  if (intervalHandle) return;
  setTimeout(() => checkForUpdates(client), 15000);
  intervalHandle = setInterval(() => checkForUpdates(client), CHECK_INTERVAL_MS);
  if (typeof intervalHandle.unref === 'function') intervalHandle.unref();
}

module.exports = { startUpdateNotifier, checkForUpdates };

