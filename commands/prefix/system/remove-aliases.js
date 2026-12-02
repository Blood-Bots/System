const fs = require("fs");
const path = require("path");
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const Alias = require('../../../models/users/Alias');
const { loadAliases } = require("../../../handlers/commandHandler");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "remove-aliases",
  description: "حذف اختصار أمر",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";
    try {
      if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return;
      }
      const commandName = args[0]?.toLowerCase();
      const targetAliases = args.slice(1).map((a) => a.toLowerCase());
      if (!commandName || targetAliases.length === 0) {
        return message.reply(
          `${emojis.error} ${t("system.rem_alias_usage", lang, { prefix })}`
        );
      }
      const result = await Alias.findOneAndUpdate(
        { guildId: message.guild.id, commandName },
        { $pull: { aliases: { $in: targetAliases } } },
        { returnDocument: 'after' }
      );
      if (!result) {
        return message.reply(
          `${emojis.error} ${t("system.rem_alias_not_found", lang, { cmd: commandName })}`
        );
      }
      if (result.aliases.length === 0) {
        await Alias.deleteOne({ _id: result._id });
      }
      await loadAliases();
      let replyMsg = `${emojis.success} ${t("system.rem_alias_updated", lang, { cmd: commandName })}`;
      replyMsg += `\n${t("system.rem_alias_remaining", lang)} ${result.aliases.length > 0 ? result.aliases.join(", ") : t("system.rem_alias_none", lang)}`;
      message.reply(replyMsg);
    } catch (error) {
      console.error("Error in remove-aliases command:", error);
      message.reply(`${emojis.error} ${t("system.rem_alias_error", lang)}`);
    }
  },
};
