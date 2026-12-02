const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "font",
  aliases: ["bold", "عريض"],
  description: "تحويل النص إلى خط عريض / Convert text to bold font",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    try {
      if (!args.length) {
        return message.reply(`> **${emojis.error} ${t("general.font_missing", lang)}**`);
      }
      const text = args.join(" ");
      let convertedText = text
        .replaceAll("a", "𝐚").replaceAll("A", "𝐀")
        .replaceAll("b", "𝐛").replaceAll("B", "𝐁")
        .replaceAll('c', "𝐜").replaceAll("C", "𝐂")
        .replaceAll("d", "𝐝").replaceAll("D", "𝐃")
        .replaceAll("e", "𝐞").replaceAll("E", "𝐄")
        .replaceAll("f", "𝐟").replaceAll("F", "𝐅")
        .replaceAll("g", "𝐠").replaceAll("G", "𝐆")
        .replaceAll("h", "𝐡").replaceAll("H", "𝐇")
        .replaceAll("i", "𝐢").replaceAll("I", "𝐈")
        .replaceAll("j", "𝐣").replaceAll("J", "𝐉")
        .replaceAll("k", "𝐤").replaceAll("K", "𝐊")
        .replaceAll("l", "𝐥").replaceAll("L", "𝐋")
        .replaceAll("m", "𝐦").replaceAll("M", "𝐌")
        .replaceAll("n", "𝐧").replaceAll("N", "𝐍")
        .replaceAll("o", "𝐨").replaceAll("O", "𝐎")
        .replaceAll("p", "𝐩").replaceAll("P", "𝐏")
        .replaceAll("q", "𝐪").replaceAll("Q", "𝐐")
        .replaceAll("r", "𝐫").replaceAll("R", "𝐑")
        .replaceAll("s", "𝐬").replaceAll("S", "𝐒")
        .replaceAll("t", "𝐭").replaceAll("T", "𝐓")
        .replaceAll("u", "𝐮").replaceAll("U", "𝐔")
        .replaceAll("v", "𝐯").replaceAll("V", "𝐕")
        .replaceAll("w", "𝐰").replaceAll("W", "𝐖")
        .replaceAll("x", "𝐱").replaceAll("X", "𝐗")
        .replaceAll("y", "𝐲").replaceAll("Y", "𝐘")
        .replaceAll("z", "𝐳").replaceAll("Z", "𝐙")
        .replaceAll("1", "𝟏").replaceAll("2", "𝟐")
        .replaceAll("3", "𝟑").replaceAll("4", "𝟒")
        .replaceAll("5", "𝟓").replaceAll("6", "𝟔")
        .replaceAll("7", "𝟕").replaceAll("8", "𝟖")
        .replaceAll("9", "𝟗").replaceAll("0", "𝟎");
      await message.reply({
        content: convertedText
      });
    } catch (error) {
      console.error("Error in font prefix command:", error);
      await message.reply(`${emojis.error} ${t("general.font_error", lang)}`);
    }
  },
};
