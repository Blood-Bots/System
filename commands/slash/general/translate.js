const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");

const LANGUAGE_CHOICES = [
  { name: "Arabic (العربية)", value: "ar" },
  { name: "English", value: "en" },
  { name: "French (Français)", value: "fr" },
  { name: "German (Deutsch)", value: "de" },
  { name: "Spanish (Español)", value: "es" },
  { name: "Turkish (Türkçe)", value: "tr" },
  { name: "Russian (Русский)", value: "ru" },
  { name: "Italian (Italiano)", value: "it" },
  { name: "Portuguese (Português)", value: "pt" },
  { name: "Japanese (日本語)", value: "ja" },
  { name: "Chinese (中文)", value: "zh-cn" },
  { name: "Korean (한국어)", value: "ko" },
];

const { translateText } = require("../../../utils/features/translator");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("translate")
    .setDescription("Translate text to a specified language / ترجمة نص إلى لغة محددة")
    .addStringOption((option) =>
      option
        .setName("text")
        .setDescription("The text you want to translate / النص المراد ترجمته")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("to")
        .setDescription("Target language (Default: English) / اللغة الهدف (الافتراضي: الإنجليزية)")
        .setRequired(false)
        .addChoices(...LANGUAGE_CHOICES)
    ),

  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    const text = interaction.options.getString("text");
    const targetLang = interaction.options.getString("to") || "en";

    const result = await translateText(text, targetLang);
    if (!result || !result.translated) {
      return interaction.editReply({
        content: `${emojis.error} ${t("general.tr_failed", lang)}`,
      });
    }

    const embed = new EmbedBuilder()
      .setColor("#5865F2")
      .setTitle(t("general.tr_title", lang))
      .addFields(
        { name: t("general.tr_original", lang), value: text.length > 1024 ? text.substring(0, 1021) + "..." : text },
        { name: t("general.tr_result", lang, { lang: targetLang.toUpperCase() }), value: result.translated.length > 1024 ? result.translated.substring(0, 1021) + "..." : result.translated }
      )
      .setFooter({ text: t("general.requested_by", lang, { user: interaction.user.tag }), iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  },
};
