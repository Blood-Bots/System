const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const configProvider = require('../../../systems/core/configProvider');
const { getBotLang } = require('../../../utils/core/i18n');
const { performUpdate, getOwnerIds } = require('../../../systems/core/autoUpdater');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('update')
    .setDescription('فحص وتحديث البوت من GitHub (للأونر فقط)'),

  async execute(interaction) {
    if (!getOwnerIds().includes(interaction.user.id)) {
      return interaction.reply({ content: '❌ هذا الأمر مخصص لأونر البوت فقط.', flags: MessageFlags.Ephemeral });
    }

    const isEn = getBotLang(configProvider) === 'en';
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const res = await performUpdate();
      if (!res.updated) {
        if (res.reason === 'up_to_date') {
          return interaction.editReply({
            content: isEn
              ? `✅ Bot is already up to date! (\`${res.sha.slice(0, 7)}\`)`
              : `✅ البوت محدث بالفعل إلى آخر إصدار! (\`${res.sha.slice(0, 7)}\`)`,
          });
        }
        return interaction.editReply({
          content: isEn ? '❌ Failed to check GitHub for updates.' : '❌ تعذر الاتصال بـ GitHub لفحص التحديثات.',
        });
      }

      await interaction.editReply({
        content: isEn
          ? `✅ **Updated to \`${res.sha.slice(0, 7)}\`!**\n🔄 Restarting container...`
          : `✅ **تم التحديث إلى \`${res.sha.slice(0, 7)}\`!**\n🔄 جاري إعادة تشغيل الكونتينر...`,
      });

      setTimeout(() => process.exit(0), 1500);
    } catch (err) {
      await interaction.editReply({ content: `❌ ${err.message}` });
    }
  },
};
