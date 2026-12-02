const { afk } = require('../../../utils/features/afk');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  name: "afk",
  description: "تعيين حالة AFK (بعيد عن الكيبورد)",
  execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const reason = args.join(" ").replace(/@everyone/g, "@\u200beveryone").replace(/@here/g, "@\u200bhere") || "AFK";
    afk.set(message.author.id, {
      time: Date.now(),
      reason,
    });
    message.reply({ 
      content: t("general.afk_set", lang, { user: message.member.displayName, reason }),
      allowedMentions: { parse: [] }
    });
  },
};
