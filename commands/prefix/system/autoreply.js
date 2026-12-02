const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const AutoReply = require('../../../models/automation/AutoReply');
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.member?.permissions.has(PermissionFlagsBits.Administrator)) {
      return;
    }
    const prefix = configProvider.get("PREFIX") || "$";
    const contentWithoutCommand = message.content
      .slice(prefix.length)  
      .replace(/^autoreply\s*/i, "")  
      .trim();
    const fullInput = contentWithoutCommand;
    if (!fullInput.includes("|")) {
      return message.reply(
        `${emojis.error} ${t("system.ar_invalid_format", lang, { prefix })}`
      );
    }
    const pipeIndex = fullInput.indexOf("|");
    const triggerRaw = fullInput.substring(0, pipeIndex).trim();
    let responseRaw = fullInput.substring(pipeIndex + 1).trim();
    let allowedRoles = [];
    const roleFlagRegex = /\s+(-r|--roles)\s+(.+)$/i;
    const match = responseRaw.match(roleFlagRegex);
    if (match) {
      const rolesPart = match[2];
      responseRaw = responseRaw.replace(match[0], "").trim();
      const roleMatches = rolesPart.matchAll(/<@&(\d+)>|(\d+)/g);
      for (const roleMatch of roleMatches) {
        const roleId = roleMatch[1] || roleMatch[2];
        if (message.guild.roles.cache.has(roleId)) {
          allowedRoles.push(roleId);
        }
      }
    }
    if (!triggerRaw || !responseRaw) {
      return message.reply(`${emojis.error} ${t("system.ar_missing", lang)}`);
    }
    await AutoReply.findOneAndUpdate(
      { guildId: message.guild.id, trigger: triggerRaw },
      {
        response: responseRaw,
        allowedRoles: allowedRoles,
        createdBy: message.author.id,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    let replyMsg = `${emojis.success} ${t("system.ar_saved", lang, { trigger: triggerRaw, response: responseRaw.substring(0, 50) })}`;
    if (allowedRoles.length > 0) {
      replyMsg += t("system.ar_roles", lang, { roles: allowedRoles.map((id) => `<@&${id}>`).join(", ") });
    }
    await message.reply(replyMsg);
  } catch (error) {
    console.error("Error in autoreply command:", error);
    await message.reply(`${emojis.error} ${t("system.ar_error", lang)}`);
  }
}
module.exports = {
  name: "autoreply",
  description: "إعداد الرد التلقائي",
  execute,
};
