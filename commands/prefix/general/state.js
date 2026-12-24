const { AttachmentBuilder } = require('discord.js');
const { renderStateImage } = require('../../../utils/features/leaderboardImage');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

function parsePeriod(args = []) {
  const value = String(args[0] || '').toLowerCase();
  if (['day', 'daily', 'today', 'يوم', 'اليوم'].includes(value)) return 'daily';
  if (['yesterday', 'lastdaily', 'امس', 'أمس', 'امبارح', 'البارحة'].includes(value)) return 'yesterday';
  if (['week', 'weekly', 'اسبوع', 'أسبوع', 'هذاالأسبوع'].includes(value)) return 'weekly';
  if (['total', 'all', 'alltime', 'عام', 'كامل'].includes(value)) return 'total';
  return 'daily';
}

async function execute(client, message, args) {
  try {
    const period = parsePeriod(args);
    const buffer = await renderStateImage({
      guild: message.guild,
      period,
    });
    await message.reply({
      files: [new AttachmentBuilder(buffer, { name: 'state.png' })],
      allowedMentions: { parse: [] },
    });
  } catch (error) {
    console.error('Error in state command:', error);
    await message.reply(t('general.state_error', getBotLang(configProvider))).catch(() => {});
  }
}

module.exports = {
  name: 'state',
  description: 'Display server message statistics as an image',
  aliases: ['stats', 'إحصائيات', 'احصائيات'],
  execute,
};
