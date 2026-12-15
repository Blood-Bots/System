const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { exec } = require('child_process');
const { promisify } = require('util');
const configProvider = require('../../../systems/core/configProvider');
const { getBotLang } = require('../../../utils/core/i18n');

const execAsync = promisify(exec);

module.exports = {
  data: new SlashCommandBuilder()
    .setName('update')
    .setDescription('تحديث البوت من GitHub وإعادة تشغيل الكونتينر (للأونر فقط)'),

  async execute(interaction) {
    const raw = configProvider.get('OWNER_ID') || process.env.OWNER_ID || '';
    const owners = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
    if (!owners.includes(interaction.user.id)) {
      return interaction.reply({ content: '❌ هذا الأمر مخصص لأونر البوت فقط.', flags: MessageFlags.Ephemeral });
    }

    const isEn = getBotLang(configProvider) === 'en';
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const { stdout } = await execAsync('git pull', { timeout: 30000 });
      if (stdout.includes('Already up to date')) {
        return interaction.editReply({
          content: isEn ? '✅ Bot is already up to date!' : '✅ البوت محدث بالفعل إلى آخر إصدار!',
        });
      }

      if (stdout.includes('package.json') || stdout.includes('package-lock.json')) {
        await execAsync('npm install --omit=dev', { timeout: 120000 }).catch(() => {});
      }

      await interaction.editReply({
        content: isEn
          ? `✅ **Updated!**\n\`\`\`\n${stdout.trim().slice(0, 1500)}\n\`\`\`\n🔄 Restarting container...`
          : `✅ **تم التحديث!**\n\`\`\`\n${stdout.trim().slice(0, 1500)}\n\`\`\`\n🔄 جاري إعادة تشغيل الكونتينر...`,
      });

      setTimeout(() => process.exit(0), 1500);
    } catch (err) {
      await interaction.editReply({
        content: `❌ ${err.message}`,
      });
    }
  },
};

