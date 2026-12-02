const configProvider = require("../../../systems/core/configProvider");
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "setbanner",
  description: "تغيير بانر البوت (للأونر فقط - يتطلب مستوى Boost معين للبوت)",
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const owners = configProvider.getArray("OWNER_ID") || [];
    const envOwners = (process.env.OWNER_ID || "").split(",").map(s => s.trim()).filter(Boolean);
    const allOwners = [...new Set([...owners, ...envOwners])];

    if (!allOwners.includes(message.author.id)) {
      return message.reply(`${emojis.error} ${t("owner.only", lang)}`);
    }

    const attachment = message.attachments?.first?.();
    const bannerUrl = attachment?.url || (args && args[0] && args[0].startsWith("http") ? args[0] : null);

    if (!bannerUrl) {
      return message.reply(`${emojis.error} ${t("owner.setbanner_missing", lang)}`);
    }

    try {
      await client.user.setBanner(bannerUrl);
      return message.reply(`${emojis.success} ${t("owner.setbanner_success", lang)}`);
    } catch (error) {
      console.error("Error in setbanner command:", error);
      return message.reply(`${emojis.error} ${t("owner.setbanner_error", lang)}`);
    }
  },
};
