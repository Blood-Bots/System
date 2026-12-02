const configProvider = require('../../systems/core/configProvider');
const emojis = require('../../data/emojis');
const { t, getBotLang } = require('./i18n');

function isOwner(userId) {
  return configProvider.getArray('OWNER_ID').includes(String(userId));
}

function deny(message) {
  return message.reply(`${emojis.error} ${t('owner.owners_only', getBotLang(configProvider))}`);
}

module.exports = { isOwner, deny };
