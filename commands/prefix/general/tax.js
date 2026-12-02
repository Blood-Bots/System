const configProvider = require('../../../systems/core/configProvider');
const probotTax = require("discord-probot-tax");
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("general.tax_missing", lang, { prefix })}`
      );
    }
    const amountString = args[0].trim();
    const numberMatch = amountString.match(/^(\d+(?:\.\d+)?)\s*([kmb])?$/i);
    if (!numberMatch) {
      return message.reply(
        `${emojis.error} ${t("general.tax_invalid", lang, { prefix })}`
      );
    }
    const numberPart = numberMatch[1];
    const suffix = (numberMatch[2] || "").toLowerCase();
    const finalAmountString = numberPart + suffix;
    const taxResult = probotTax(finalAmountString);
    const amountAfterTax = taxResult.amount + taxResult.difference;
    const formattedAfterTax = Math.floor(amountAfterTax).toString();
    await message.reply({
      content: `> ${emojis.taxCoins} ${t("general.tax_result", lang, { amount: formattedAfterTax })}`,
    });
  } catch (error) {
    console.error("[TAX COMMAND] Error:", error);
    await message.reply(`${emojis.error} ${t("general.tax_error", lang)}`);
  }
}
module.exports = {
  name: "tax",
  description: "حساب ضريبة بروبوت",
  execute,
};
