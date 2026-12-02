const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("general.calc_missing", lang, { prefix })}`
      );
    }
    const expression = args.join(" ");
    let parsed = expression
      .replace(/×/gi, "*")
      .replace(/÷/gi, "/")
      .replace(/\^/g, "**")
      .replace(/\bx\b/gi, "*");
    parsed = parsed.replace(/(\d+(?:\.\d+)?)\s*%(?!\s*\d)/g, "($1/100)");
    const mathMap = {
      "pi": "Math.PI",
      "e": "Math.E",
      "sin": "Math.sin",
      "cos": "Math.cos",
      "tan": "Math.tan",
      "sqrt": "Math.sqrt",
      "abs": "Math.abs",
      "log": "Math.log",
      "pow": "Math.pow",
      "round": "Math.round",
      "floor": "Math.floor",
      "ceil": "Math.ceil"
    };
    for (const [key, value] of Object.entries(mathMap)) {
      const regex = new RegExp(`\\b${key}\\b`, "gi");
      parsed = parsed.replace(regex, value);
    }
    const allowedTokens = /(?:\d+(?:\.\d+)?|\+|-|\*|\/|%|\(|\)|\.|,|\s+|Math\.(?:PI|E|sin|cos|tan|sqrt|abs|log|pow|round|floor|ceil))/gi;
    const remaining = parsed.replace(allowedTokens, "");
    if (remaining.trim() !== "") {
      return message.reply(
        `${emojis.error} ${t("general.calc_invalid_chars", lang)}`
      );
    }
    try {
      const result = Function(`"use strict"; return (${parsed})`)();
      if (typeof result !== "number" || !isFinite(result)) {
        return message.reply(`${emojis.error} ${t("general.calc_invalid_result", lang)}`);
      }
      let formattedResult = result.toString();
      if (formattedResult.includes(".")) {
        formattedResult = parseFloat(result.toFixed(10)).toString();
      }
      await message.reply(
        `${emojis.success} ${t("general.calc_result", lang)}\n` +
          `\`\`\`\n${expression} = ${formattedResult}\n\`\`\``
      );
    } catch (error) {
      console.error("[Calc Command] Error:", error);
      return message.reply(`${emojis.error} ${t("general.calc_invalid_expr", lang)}`);
    }
  } catch (error) {
    console.error("Error in calc command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "calc",
  description: "إجراء عمليات حسابية بسيطة",
  execute,
};
