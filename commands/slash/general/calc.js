const { SlashCommandBuilder } = require('discord.js');
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    const expression = interaction.options.getString('expression');
    if (!expression) {
      return interaction.reply({
        content: `${emojis.error} ${t('general.calc_missing', lang, { prefix: '/' })}`
      });
    }
    const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, '');
    if (sanitized !== expression) {
      return interaction.reply({
        content: `${emojis.error} ${t('general.calc_invalid_chars', lang)}`
      });
    }
    try {
      const result = Function(`"use strict"; return (${sanitized})`)();
      if (typeof result !== 'number' || !isFinite(result)) {
        return interaction.reply({
          content: `${emojis.error} ${t('general.calc_invalid_result', lang)}`
        });
      }
      let formattedResult = result.toString();
      if (formattedResult.includes('.')) {
        formattedResult = parseFloat(result.toFixed(10)).toString();
      }
      await interaction.reply({
        content: `${emojis.success} ${t('general.calc_result', lang)}\n\`\`\`\n${expression} = ${formattedResult}\n\`\`\``
      });
    } catch (error) {
      console.error('[Calc Command] Error:', error);
      return interaction.reply({
        content: `${emojis.error} ${t('general.calc_invalid_expr', lang)}`
      });
    }
  } catch (error) {
    console.error('Error in calc slash command:', error);
    await interaction.reply({
      content: `${emojis.error} ${t('admin.cmd_error', lang)}`
    });
  }
}
const data = new SlashCommandBuilder()
  .setName('calc')
  .setDescription('آلة حاسبة')
  .addStringOption(option =>
    option.setName('expression')
      .setDescription('العملية الحسابية (مثال: 10 + 5)')
      .setRequired(true)
  );
module.exports = { slashExecute, data };