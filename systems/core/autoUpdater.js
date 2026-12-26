// Auto-updater for Blood System via GitHub REST API
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } = require('discord.js');
const configProvider = require('./configProvider');
const { getBotLang } = require('../../utils/core/i18n');

const execAsync = promisify(exec);

const REPO = 'Blood-Bots/System';
const BRANCH = 'main';
const VERSION_FILE = path.join(__dirname, '..', '..', 'data', 'last_commit.txt');

let lastNotifiedSha = null;
let checkInterval = null;

function getOwnerIds() {
  const raw = configProvider.get('OWNER_ID') || process.env.OWNER_ID || '';
  return String(raw).split(',').map((s) => s.trim()).filter(Boolean);
}

function getLocalSha() {
  try {
    if (fs.existsSync(VERSION_FILE)) {
      return fs.readFileSync(VERSION_FILE, 'utf8').trim();
    }
  } catch {}
  return null;
}

function saveLocalSha(sha) {
  try {
    fs.mkdirSync(path.dirname(VERSION_FILE), { recursive: true });
    fs.writeFileSync(VERSION_FILE, sha.trim(), 'utf8');
  } catch {}
}

async function fetchLatestCommit() {
  const res = await fetch(`https://api.github.com/repos/${REPO}/commits/${BRANCH}`, {
    cache: 'no-store',
    headers: {
      'User-Agent': 'Blood-System-Updater',
      'Accept': 'application/vnd.github.v3+json',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
    },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return {
    sha: data.sha,
    message: data.commit?.message || 'New update',
  };
}

async function checkForUpdates(client) {
  try {
    const latest = await fetchLatestCommit();
    if (!latest?.sha) return;

    const localSha = getLocalSha();
    if (!localSha) {
      // First run: record current commit so we only notify on future pushes
      saveLocalSha(latest.sha);
      await configProvider.set('LAST_NOTIFIED_UPDATE_ID', latest.sha).catch(() => {});
      console.log(`[AutoUpdater] Initialized at commit ${latest.sha.slice(0, 7)}`);
      return;
    }

    const lastSavedNotified = configProvider.get('LAST_NOTIFIED_UPDATE_ID');
    if (latest.sha === localSha || latest.sha === lastNotifiedSha || latest.sha === lastSavedNotified) return;
    console.log(`[AutoUpdater] New update detected: ${latest.sha.slice(0, 7)} (local: ${localSha.slice(0, 7)})`);

    lastNotifiedSha = latest.sha;
    await configProvider.set('LAST_NOTIFIED_UPDATE_ID', latest.sha).catch(() => {});
    const isEn = getBotLang(configProvider) === 'en';

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(isEn ? '🚀 New Bot Update Available!' : '🚀 يتوفر تحديث جديد للبوت!')
      .setDescription(
        isEn
          ? `A new update has been pushed to GitHub.\n**Commit:** \`${latest.sha.slice(0, 7)}\`\n**Details:** ${latest.message.trim()}`
          : `تم رفع تحديث جديد على GitHub.\n**الكوميت:** \`${latest.sha.slice(0, 7)}\`\n**التفاصيل:** ${latest.message.trim()}`
      )
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('system_git_update')
        .setLabel('Update')
        .setEmoji('🔄')
        .setStyle(ButtonStyle.Success)
    );

    for (const ownerId of getOwnerIds()) {
      const user = await client.users.fetch(ownerId).catch(() => null);
      if (user) {
        await user.send({ embeds: [embed], components: [row] }).catch(() => {});
      }
    }
  } catch {}
}

function startAutoUpdater(client, intervalMs = 60 * 1000) {
  if (checkInterval) clearInterval(checkInterval);
  setTimeout(() => checkForUpdates(client), 5000);
  checkInterval = setInterval(() => checkForUpdates(client), intervalMs);
}

async function handleUpdateButton(interaction) {
  if (!interaction.isButton() || interaction.customId !== 'system_git_update') return false;

  if (!getOwnerIds().includes(interaction.user.id)) {
    await interaction.reply({ content: '❌ هذا الزر مخصص لأونر البوت فقط.', flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  }

  const isEn = getBotLang(configProvider) === 'en';
  await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

  try {
    const rootDir = path.join(__dirname, '..', '..');
    const latest = await fetchLatestCommit();

    // Download tarball from GitHub and extract over rootDir (preserving .env, node_modules, data, and docs)
    const cmd = `curl -sL "https://codeload.github.com/${REPO}/tar.gz/refs/heads/${BRANCH}" | tar -xz --strip-components=1 --exclude='.env' --exclude='node_modules' --exclude='data' --exclude='CODE_OF_CONDUCT.md' --exclude='CONTRIBUTING.md' --exclude='README.ar.md' --exclude='README.md' --exclude='SECURITY.md' --exclude='LICENSE' -C "${rootDir}"`;
    await execAsync(cmd, { timeout: 60000 });

    if (latest?.sha) {
      saveLocalSha(latest.sha);
      lastNotifiedSha = latest.sha;
      await configProvider.set('LAST_NOTIFIED_UPDATE_ID', latest.sha).catch(() => {});
    }

    await interaction.editReply({
      content: isEn
        ? '✅ **Updated successfully!**\n🔄 Restarting container...'
        : '✅ **تم التحديث بنجاح!**\n🔄 جاري إعادة تشغيل الكونتينر تلقائياً...',
    }).catch(() => {});

    setTimeout(() => process.exit(0), 1500);
  } catch (err) {
    await interaction.editReply({
      content: isEn ? `❌ Update failed: ${err.message}` : `❌ فشل التحديث: ${err.message}`,
    }).catch(() => {});
  }

  return true;
}

async function performUpdate() {
  const latest = await fetchLatestCommit();
  const localSha = getLocalSha();
  if (!latest?.sha) {
    return { updated: false, reason: 'fetch_failed' };
  }
  if (localSha && latest.sha === localSha) {
    return { updated: false, reason: 'up_to_date', sha: latest.sha };
  }

  const rootDir = path.join(__dirname, '..', '..');
  const cmd = `curl -sL "https://codeload.github.com/${REPO}/tar.gz/refs/heads/${BRANCH}" | tar -xz --strip-components=1 --exclude='.env' --exclude='node_modules' --exclude='data' --exclude='CODE_OF_CONDUCT.md' --exclude='CONTRIBUTING.md' --exclude='README.ar.md' --exclude='README.md' --exclude='SECURITY.md' --exclude='LICENSE' -C "${rootDir}"`;
  await execAsync(cmd, { timeout: 60000 });
  saveLocalSha(latest.sha);
  lastNotifiedSha = latest.sha;
  await configProvider.set('LAST_NOTIFIED_UPDATE_ID', latest.sha).catch(() => {});
  return { updated: true, sha: latest.sha, message: latest.message };
}

module.exports = {
  startAutoUpdater,
  checkForUpdates,
  handleUpdateButton,
  performUpdate,
  getOwnerIds,
};
