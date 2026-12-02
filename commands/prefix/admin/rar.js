const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  name: "rar",
  description: "إزالة جميع الرتب من عضو معين (Remove All Roles)",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    try {
      if (!message.guild) {
        return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
      }
      if (!hasCommandAccess(message.member, "role")) {
        return;
      }
      const target =
        message.mentions.members.first() ||
        (args[0] && (await message.guild.members.fetch(args[0]).catch(() => null)));
      if (!target) {
        return message.reply(
          `${emojis.error} ${t("admin.rar_specify_user", lang, { prefix: configProvider.get("PREFIX") })}`
        );
      }
      const isOwner = message.author.id === message.guild.ownerId;
      const execEffPos = getEffectiveHighestPosition(message.member);
      const targetEffPos = getEffectiveHighestPosition(target);
      const botEffPos = getEffectiveHighestPosition(message.guild.members.me);
      if (!isOwner) {
        if (targetEffPos >= execEffPos && target.id !== message.author.id) {
          return message.reply(`${emojis.error} ${t("admin.rar_higher_role", lang)}`);
        }
      }
      if (target.id === message.guild.ownerId) {
        return message.reply(`${emojis.error} ${t("admin.rar_owner", lang)}`);
      }
      if (botEffPos <= targetEffPos && target.id !== client.user.id) {
        return message.reply(`${emojis.error} ${t("admin.rar_bot_higher", lang)}`);
      }
      const botHighestPos = message.guild.members.me.roles.highest.position;
      const rolesToRemove = target.roles.cache.filter(role => 
        role.id !== message.guild.id && 
        !role.managed &&
        role.position < botHighestPos &&
        (isOwner || role.position < execEffPos)
      );
      if (rolesToRemove.size === 0) {
        return message.reply(`${emojis.info} ${t("admin.rar_no_removable", lang)}`);
      }
      const statusMsg = await message.reply(`${emojis.loading} ${t("admin.rar_progress", lang, { count: rolesToRemove.size, target })}`);
      try {
        const roleIds = Array.from(rolesToRemove.keys());
        await target.roles.remove(roleIds, `RAR command by ${message.author.tag}`);
        await statusMsg.edit(`${emojis.success} ${t("admin.rar_success", lang, { count: rolesToRemove.size, target })}`);
      } catch (err) {
        console.error("[RAR] Error removing roles:", err);
        await statusMsg.edit(`${emojis.error} ${t("admin.rar_error", lang, { error: err.message })}`);
      }
    } catch (error) {
      console.error("Error in rar command:", error);
      message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
    }
  },
};
