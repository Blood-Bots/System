const { t, getBotLang } = require('../utils/core/i18n');
const _cpI18n = require('../systems/core/configProvider');
const { ComponentType } = require("discord.js");
const emojis = require("../data/emojis");

function attachV2Handler({ message, allowedCustomIds, onRoute }) {
  if (!message) return;
  const collector = message.createMessageComponentCollector();

  collector.on("collect", async (i) => {
    if (allowedCustomIds && !allowedCustomIds.includes(i.customId)) return;

    try {
      const result = await onRoute(i);
      if (result?.components && !i.replied && !i.deferred) {
        await i.update(result).catch(err => {
          if (err.code !== 40060 && err.code !== 10062) throw err;
        });
      }
    } catch (error) {
      if (error.code === 40060 || error.code === 10062) return;
      console.error("[V2 Handler collect ERROR]", error);
      if (!i.replied && !i.deferred) {
        await i
          .reply({
            content: t('handlers.v2_err', getBotLang(_cpI18n), { emoji: emojis.error }),
            flags: 64,
          })
          .catch(() => { });
      }
    }
  });
}

module.exports = { attachV2Handler };

