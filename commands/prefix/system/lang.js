const { PermissionFlagsBits } = require("discord.js");
const configProvider = require("../../../systems/core/configProvider");
const emojis = require("../../../data/emojis");
const { t, getBotLang, SUPPORTED_LANGS } = require("../../../utils/core/i18n");

function isAuthorized(message) {
  if (!message.guild || !message.member) return false;
  if (message.guild.ownerId === message.author.id) return true;
  if (message.member.permissions.has(PermissionFlagsBits.Administrator)) return true;

  const owners = configProvider.getArray("OWNER_ID") || [];
  const envOwners = (process.env.OWNER_ID || "").split(",").map(s => s.trim()).filter(Boolean);
  return owners.includes(message.author.id) || envOwners.includes(message.author.id);
}

function normalizeLangInput(raw) {
  if (!raw) return null;
  const v = String(raw).trim().toLowerCase();
  if (["ar", "arabic", "عربي", "العربية"].includes(v)) return "ar";
  if (["en", "eng", "english", "انجليزي", "إنجليزي", "الإنجليزية"].includes(v)) return "en";
  return SUPPORTED_LANGS.includes(v) ? v : null;
}

module.exports = {
  name: "lang",
  aliases: ["language", "لغة", "لغه", "اللغة"],
  description: "تغيير لغة البوت في السيرفر (ar / en)",
  async execute(client, message, args) {
    const currentLang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";

    if (!isAuthorized(message)) {
      return message.reply(`${emojis.error} ${t("ui_utils.lang_no_perm", currentLang)}`);
    }

    if (!args || !args.length) {
      const langName = currentLang === "en" ? "English" : "العربية";
      return message.reply(t("ui_utils.lang_current", currentLang, { langName, langCode: currentLang, prefix }));
    }

    const targetLang = normalizeLangInput(args[0]);
    if (!targetLang) {
      return message.reply(`${emojis.error} ${t("ui_utils.lang_invalid", currentLang, { prefix })}`);
    }

    try {
      await configProvider.set("BOT_LANG", targetLang);
      const langName = targetLang === "en" ? "English" : "العربية";
      return message.reply(`${emojis.success} ${t("ui_utils.lang_updated", targetLang, { langName, langCode: targetLang })}`);
    } catch (error) {
      console.error("Error in lang command:", error);
      return message.reply(`${emojis.error} ${t("ui_utils.lang_err", currentLang)}`);
    }
  }
};

