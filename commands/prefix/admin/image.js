const path = require("path");
const https = require("https");
const http = require("http");
const configProvider = require("../../../systems/core/configProvider");
const { saveCardBackground } = require("../../../utils/features/cardBackground");
const emojis = require('../../../data/emojis');
const { t, getBotLang } = require('../../../utils/core/i18n');

function download(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https:") ? https : http;
    client.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        return download(response.headers.location).then(resolve, reject);
      }
      if (response.statusCode !== 200) {
        response.resume();
        return reject(new Error(`HTTP ${response.statusCode}`));
      }
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => resolve(Buffer.concat(chunks)));
      response.on("error", reject);
    }).on("error", reject);
  });
}

async function execute(client, message, args) {
  const owners = configProvider.getArray("OWNER_ID");
  if (!owners.includes(message.author.id)) return;
  const lang = getBotLang(configProvider);
  const attachment = message.attachments?.first?.();
  const source = attachment?.url || args[0];
  if (!source) return message.reply(`${emojis.error} ${t("admin.image_missing", lang)}`);
  try {
    const buffer = await download(source);
    await saveCardBackground(buffer);
    return message.reply(`${emojis.success} ${t("admin.image_success", lang)}`);
  } catch {
    return message.reply(`${emojis.error} ${t("admin.image_error", lang)}`);
  }
}

module.exports = { name: "image", description: "تغيير خلفية بطاقات Nitro و Boost", execute };
