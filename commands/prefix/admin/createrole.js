const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { t, getBotLang } = require("../../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");
module.exports = {
  name: "createrole",
  description: "إنشاء رتبة جديدة",
  executeStr: "createrole <role_name>",
  permissions: [PermissionFlagsBits.ManageRoles],
  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    try {
      if (!message.guild) {
        return message.reply(
          `${emojis.error} ${t("admin.guild_only", lang)}`
        );
      }
      if (!hasCommandAccess(message.member, "createrole")) {
        return;
      }
      if (
        !message.guild.members.me.permissions.has(
          PermissionFlagsBits.ManageRoles
        )
      ) {
        return message.reply(`${emojis.error} ${t("admin.createrole_no_perm", lang)}`);
      }
      const prefix = configProvider.get("PREFIX");
      const contentNoPrefix = message.content.slice(prefix.length).trim();
      const firstSpaceIndex = contentNoPrefix.search(/\s/);
      let input = "";
      if (firstSpaceIndex !== -1) {
        input = contentNoPrefix.slice(firstSpaceIndex).trim();
      }
      const roleNames = input
        .split("\n")
        .map((n) => n.trim())
        .filter((n) => n.length > 0);
      if (roleNames.length === 0) {
        return message.reply({
          content: `${emojis.error} ${t("admin.createrole_specify_name", lang)}`,
          ephemeral: true,
        });
      }
      if (roleNames.length === 1) {
        const name = roleNames[0];
        if (name.length > 100) {
          return message.reply({
            content: `${emojis.error} ${t("admin.createrole_max_len", lang)}`,
            ephemeral: true,
          });
        }
        try {
          await message.guild.roles.create({
            name: name,
            hoist: true,
            reason: `Created by ${message.author.tag} (prefix command)`,
          });
          return message.reply({
            content: `${emojis.success} ${t("admin.createrole_success", lang, { name })}`,
            ephemeral: true,
          });
        } catch (e) {
          console.error(`Prefix createrole failed for ${name}:`, e);
          return message.reply({
            content: `${emojis.error} ${t("admin.createrole_error", lang)}`,
            ephemeral: true,
          });
        }
      }
      let createdCount = 0;
      let failedCount = 0;
      for (const name of roleNames) {
        if (name.length > 100) {
          failedCount++;
          continue;
        }
        try {
          await message.guild.roles.create({
            name: name,
            hoist: true,
            reason: `Created by ${message.author.tag} (prefix command)`,
          });
          createdCount++;
        } catch (e) {
          console.error(`Prefix createrole failed for ${name}:`, e);
          failedCount++;
        }
      }
      let summary = `${emojis.success} ${t("admin.createrole_done", lang)}`;
      if (createdCount > 0)
        summary += `${emojis.success} ${t("admin.createrole_created_count", lang, { count: createdCount })}`;
      if (failedCount > 0)
        summary += `${emojis.error} ${t("admin.createrole_failed_count", lang, { count: failedCount })}`;
      await message.reply({ content: summary });
    } catch (error) {
      console.error("Error in createrole prefix command:", error);
      message.reply({ content: `${emojis.error} ${t("admin.createrole_error", lang)}`, ephemeral: true });
    }
  },
};
