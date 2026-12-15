const { exec } = require('child_process');
const { promisify } = require('util');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } = require('discord.js');
const configProvider = require('./configProvider');
const { getBotLang } = require('../../utils/core/i18n');

const execAsync = promisify(exec);

let lastNotifiedSha = null;
let checkInterval = null;

function getOwnerIds() {
  const raw = configProvider.get('OWNER_ID') || process.env.OWNER_ID || '';
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

async function checkForUpdates(client) {
  try {
    await execAsync('git fetch origin', { timeout: 15000 });
    const { stdout: localSha } = await execAsync('git rev-parse HEAD');
    const { stdout: branchOut } = await execAsync('git rev-parse --abbrev-ref HEAD');
    const branch = branchOut.trim() || 'main';
    const { stdout: remoteSha } = await execAsync(`git rev-parse origin/${branch}`);

    const local = localSha.trim();
    const remote = remoteSha.trim();

    if (!remote || local === remote || remote === lastNotifiedSha) return;

    const { stdout: commitMsg } = await execAsync(`git log -1 --pretty=%B origin/${branch}`);
    lastNotifiedSha = remote;

    const lang = getBotLang(configProvider);
    const isEn = lang === 'en';

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(isEn ? '🚀 New Bot Update Available!' : '🚀 يتوفر تحديث جديد للبوت!')
      .setDescription(
        isEn
          ? `A new update has been pushed to GitHub.\n**Commit:** \`${remote.slice(0, 7)}\`\n**Details:** ${commitMsg.trim()}`
          : `تم رفع تحديث جديد على GitHub.\n**الكوميت:** \`${remote.slice(0, 7)}\`\n**التفاصيل:** ${commitMsg.trim()}`
      )
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('system_git_update')
        .setLabel('Update')
        .setEmoji('🔄')
        .setStyle(ButtonStyle.Success)
    );

    const owners = getOwnerIds();
    for (const ownerId of owners) {
      const user = await client.users.fetch(ownerId).catch(() => null);
      if (user) {
        await user.send({ embeds: [embed], components: [row] }).catch(() => {});
      }
    }
  } catch (err) {
    // Ignore git errors if not a git repo or no network
  }
}

function startAutoUpdater(client, intervalMs = 2 * 60 * 1000) {
  if (checkInterval) clearInterval(checkInterval);
  setTimeout(() => checkForUpdates(client), 15000);
  checkInterval = setInterval(() => checkForUpdates(client), intervalMs);
}

async function handleUpdateButton(interaction) {
  if (!interaction.isButton() || interaction.customId !== 'system_git_update') return false;

  const owners = getOwnerIds();
  if (!owners.includes(interaction.user.id)) {
    await interaction.reply({ content: '❌ هذا الزر مخصص لأونر البوت فقط.', flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  }

  const lang = getBotLang(configProvider);
  const isEn = lang === 'en';

  await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

  try {
    const { stdout } = await execAsync('git pull', { timeout: 30000 });
    let npmNote = '';
    if (stdout.includes('package.json') || stdout.includes('package-lock.json')) {
      await execAsync('npm install --omit=dev', { timeout: 120000 }).catch(() => {});
      npmNote = isEn ? '\n📦 Installed updated dependencies.' : '\n📦 تم تثبيت المكتبات المحدثة.';
    }
    await interaction.editReply({
      content: isEn
        ? `✅ **Updated successfully!**${npmNote}\n\`\`\`\n${stdout.trim().slice(0, 1500)}\n\`\`\`\n🔄 Restarting container...`
        : `✅ **تم التحديث بنجاح!**${npmNote}\n\`\`\`\n${stdout.trim().slice(0, 1500)}\n\`\`\`\n🔄 جاري إعادة تشغيل الكونتينر تلقائياً...`,
    }).catch(() => {});

    setTimeout(() => {
      process.exit(0);
    }, 1500);
  } catch (err) {
    await interaction.editReply({
      content: isEn
        ? `❌ Update failed:\n\`\`\`\n${err.message}\n\`\`\``
        : `❌ فشل التحديث:\n\`\`\`\n${err.message}\n\`\`\``,
    }).catch(() => {});
  }

  return true;
}

module.exports = {
  startAutoUpdater,
  checkForUpdates,
  handleUpdateButton,
};

