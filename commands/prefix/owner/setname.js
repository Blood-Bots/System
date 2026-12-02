const configProvider = require("../../../systems/core/configProvider");
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "setname",
  description: "تغيير اسم البوت (للأونر فقط)",
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const owners = configProvider.getArray("OWNER_ID") || [];
    const envOwners = (process.env.OWNER_ID || "").split(",").map(s => s.trim()).filter(Boolean);
    const allOwners = [...new Set([...owners, ...envOwners])];

    if (!allOwners.includes(message.author.id)) {
      return message.reply(`${emojis.error} ${t("owner.only", lang)}`);
    }

    if (!args || !args.length) {
      return message.reply(`${emojis.error} ${t("owner.setname_missing", lang)}`);
    }

    const newName = args.join(" ").trim();
    try {
      await client.user.setUsername(newName);
      return message.reply(`${emojis.success} ${t("owner.setname_success", lang, { name: newName })}`);
    } catch (error) {
      console.error("Error in setname command:", error);
      return message.reply(`${emojis.error} ${t("owner.setname_error", lang)}`);
    }
  },
};