const { afk } = require('../../utils/features/afk');
const configProvider = require('../../systems/core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');
module.exports = {
    name: "messageCreate",
    async execute(message) {
        if (message.author.bot || !message.guild) return;
        const lang = getBotLang(configProvider);
        if (afk.has(message.author.id)) {
            afk.delete(message.author.id);
            return message.reply({
                content: t("events.afk_removed", lang, { user: `<@${message.author.id}>` }),
                allowedMentions: { parse: [] }
            });
        }
        const mentioned = message.mentions.users.first();
        if (mentioned && afk.has(mentioned.id)) {
            const data = afk.get(mentioned.id);
            return message.reply({
                content: t("events.afk_mention", lang, { user: mentioned.displayName, reason: data.reason }),
                allowedMentions: { parse: [] }
            });
        }
    }
}