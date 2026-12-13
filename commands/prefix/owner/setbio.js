const configProvider = require("../../../systems/core/configProvider");
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "setbio",
  description: "تغيير الحالة/الوصف الخاص بالبوت (للأونر فقط)",
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const owners = configProvider.getArray("OWNER_ID") || [];
    const envOwners = (process.env.OWNER_ID || "").split(",").map(s => s.trim()).filter(Boolean);
    const allOwners = [...new Set([...owners, ...envOwners])];

    if (!allOwners.includes(message.author.id)) {
      return message.reply(`${emojis.error} ${t("owner.only", lang)}`);
    }

    if (!args || !args.length) {
      return message.reply(`${emojis.error} ${t("owner.setbio_missing", lang)}`);
    }

    const rawContent = typeof message.content === "string"
      ? message.content.replace(/^\S+[\t ]*\r?\n?/, "").trim()
      : "";
    const bio = rawContent || args.join(" ").trim();
    try {
      await client.application.edit({
        description: bio
      });
      return message.reply(`${emojis.success} ${t("owner.setbio_success", lang)}`);
    } catch (error) {
      console.error("Error in setbio command:", error);
      return message.reply(`${emojis.error} ${t("owner.setbio_error", lang)}`);
    }
  },
};
