const { EmbedBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

const { translateText } = require("../../../utils/features/translator");

module.exports = {
  name: "translate",
  aliases: ["tr", "ترجم", "ترجمة"],
  description: "Translate text to a specified language / ترجمة نص إلى لغة محددة",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";
    if (!args.length) {
      return message.reply(
        `${emojis.error || `${emojis.error}`} ${t("general.tr_missing", lang, { prefix })}`
      );
    }

    let targetLang = "en";
    let textToTranslate = args.join(" ");

    if (args[0].length <= 5 && /^[a-z]{2}(-[a-z]{2})?$/i.test(args[0])) {
      targetLang = args[0].toLowerCase();
      textToTranslate = args.slice(1).join(" ");
    }

    if (!textToTranslate) {
      return message.reply(
        `${emojis.error || `${emojis.error}`} ${t("general.tr_missing_after_lang", lang)}`
      );
    }

    const result = await translateText(textToTranslate, targetLang);
    if (!result || !result.translated) {
      return message.reply(
        `${emojis.error || `${emojis.error}`} ${t("general.tr_failed", lang)}`
      );
    }

    const embed = new EmbedBuilder()
      .setColor("#5865F2")
      .setTitle(t("general.tr_title", lang))
      .addFields(
        { name: t("general.tr_original", lang), value: textToTranslate.length > 1024 ? textToTranslate.substring(0, 1021) + "..." : textToTranslate },
        { name: t("general.tr_result", lang, { lang: targetLang.toUpperCase() }), value: result.translated.length > 1024 ? result.translated.substring(0, 1021) + "..." : result.translated }
      )
      .setFooter({ text: t("general.requested_by", lang, { user: message.author.tag }), iconURL: message.author.displayAvatarURL({ dynamic: true }) })
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  },
};
