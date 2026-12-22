const configProvider = require('../../../systems/core/configProvider');
const { getBotLang } = require('../../../utils/core/i18n');
const { performUpdate, getOwnerIds } = require('../../../systems/core/autoUpdater');

module.exports = {
  name: 'update',
  description: 'فحص وتحديث البوت من GitHub (للأونر فقط)',
  async execute(client, message) {
    const ownerIds = new Set([
      ...getOwnerIds(),
      ...(configProvider.getArray('OWNER_ID') || []),
      ...(configProvider.getArray('BOT_OWNERS') || []),
    ]);

    if (!ownerIds.has(message.author.id)) {
      return message.reply('❌ هذا الأمر مخصص لأونر البوت فقط.').catch(() => {});
    }

    const isEn = getBotLang(configProvider) === 'en';
    const msg = await message.reply(isEn ? '🔍 Checking for updates...' : '🔍 جاري فحص التحديثات...');

    try {
      const res = await performUpdate();
      if (!res.updated) {
        if (res.reason === 'up_to_date') {
          return msg.edit(
            isEn
              ? `✅ Bot is already up to date! (\`${res.sha.slice(0, 7)}\`)`
              : `✅ البوت محدث بالفعل إلى آخر إصدار! (\`${res.sha.slice(0, 7)}\`)`
          );
        }
        return msg.edit(isEn ? '❌ Failed to check GitHub for updates.' : '❌ تعذر الاتصال بـ GitHub لفحص التحديثات.');
      }

      await msg.edit(
        isEn
          ? `✅ **Updated to \`${res.sha.slice(0, 7)}\`!**\n🔄 Restarting container...`
          : `✅ **تم التحديث إلى \`${res.sha.slice(0, 7)}\`!**\n🔄 جاري إعادة تشغيل الكونتينر...`
      );

      setTimeout(() => process.exit(0), 1500);
    } catch (err) {
      await msg.edit(`❌ ${err.message}`).catch(() => {});
    }
  },
};

