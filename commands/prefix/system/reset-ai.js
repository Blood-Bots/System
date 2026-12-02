const AIHistory = require('../../../models/automation/AIHistory');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "reset-ai",
  aliases: ["resetai", "مسح-الذكاء", "فرمتة-الذكاء"],
  description: "مسح تاريخ محادثتك مع الذكاء الاصطناعي لتصفير الذاكرة / Reset your AI conversation history to clear context memory",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    try {
      const userId = message.author.id;
      const result = await AIHistory.deleteOne({ userId });
      if (result.deletedCount === 0) {
        return await message.reply({
          content: `${emojis.info} ${t("system.reset_ai_none", lang)}`,
        });
      }
      await message.reply({
        content: `${emojis.success} ${t("system.reset_ai_success", lang)}`,
      });
    } catch (error) {
      console.error("[RESET AI PREFIX COMMAND ERROR]:", error);
      await message.reply({
        content: `${emojis.error} ${t("system.reset_ai_error", lang)}`,
      });
    }
  },
};
