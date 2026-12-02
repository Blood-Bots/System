const fs = require("fs");
const path = require("path");
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const Alias = require('../../../models/users/Alias');
const { loadAliases } = require("../../../handlers/commandHandler");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "aliases",
  description: "إدارة اختصارات الأوامر",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";
    try {
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return;
      }
      const commandName = args[0]?.toLowerCase();
      const newAliases = args.slice(1).map((a) => a.toLowerCase());
      if (!commandName || newAliases.length === 0) {
        return message.reply(
          `${emojis.error} ${t("system.alias_usage", lang, { prefix })}`
        );
      }
      const prefixDir = path.join(__dirname, "../"); 
      let fileExists = false;
      function findCommandFile(dir, cmdName) {
        if (!fs.existsSync(dir)) return false;
        const items = fs.readdirSync(dir);
        for (const item of items) {
          const itemPath = path.join(dir, item);
          const stat = fs.statSync(itemPath);
          if (stat.isDirectory()) {
            if (findCommandFile(itemPath, cmdName)) return true;
          } else if (item.toLowerCase() === `${cmdName}.js`.toLowerCase()) {
            return true;
          }
        }
        return false;
      }
      fileExists = findCommandFile(prefixDir, commandName);
      if (!fileExists) {
        const existingDoc = await Alias.findOne({ guildId: message.guild.id, commandName });
        if (existingDoc) fileExists = true;
      }
      if (!fileExists) {
        return message.reply(`${emojis.error} ${t("system.alias_cmd_not_found", lang, { cmd: commandName })}`);
      }
      const result = await Alias.findOneAndUpdate(
        { guildId: message.guild.id, commandName },
        { $addToSet: { aliases: { $each: newAliases } } },
        { upsert: true, returnDocument: 'after' }
      );
      await loadAliases();
      let replyMsg = `${emojis.success} ${t("system.alias_updated", lang, { cmd: commandName })}`;
      replyMsg += `\n${t("system.alias_list", lang, { aliases: result.aliases.join(", ") })}`;
      message.reply(replyMsg);
    } catch (error) {
      console.error("Error in aliases command:", error);
      message.reply(`${emojis.error} ${t("system.alias_error", lang)}`);
    }
  },
};
