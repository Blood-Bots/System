const { SlashCommandBuilder } = require('discord.js');
const probotTax = require('discord-probot-tax');
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    const amountString = interaction.options.getString('amount');
    if (!amountString) {
      return interaction.reply({
        content: `${emojis.error} ${t('general.tax_missing', lang, { prefix: '/' })}`
      });
    }
    const numberMatch = amountString.match(/^(\d+(?:\.\d+)?)\s*([kmb])?$/i);
    if (!numberMatch) {
      return interaction.reply({
        content: `${emojis.error} ${t('general.tax_invalid', lang, { prefix: '/' })}`
      });
    }
    const numberPart = numberMatch[1];
    const suffix = (numberMatch[2] || '').toLowerCase();
    const finalAmountString = numberPart + suffix;
    const taxResult = probotTax(finalAmountString);
    const amountAfterTax = taxResult.amount + taxResult.difference;
    const formattedAfterTax = Math.floor(amountAfterTax).toString();
    await interaction.reply({
      content: `> ${emojis.taxCoins} ${t('general.tax_result', lang, { amount: formattedAfterTax })}`
    });
  } catch (error) {
    console.error('[TAX COMMAND] Error:', error);
    await interaction.reply({
      content: `${emojis.error} ${t('general.tax_error', lang)}`
    });
  }
}
const data = new SlashCommandBuilder()
  .setName('tax')
  .setDescription('حساب الضريبة لمبلغ معين')
  .addStringOption(option =>
    option.setName('amount')
      .setDescription('المبلغ (مثال: 1000, 1k, 2.5m)')
      .setRequired(true)
  );
module.exports = { slashExecute, data };