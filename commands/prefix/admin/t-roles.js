const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasBypass, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  name: "t-roles",
  description: "نقل الرتب من عضو إلى عضو آخر",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    try {
      if (!message.guild) {
        return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
      }
      if (!hasBypass(message.member) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return;
      }
      const isOwner = message.author.id === message.guild.ownerId;
      const execEffPos = getEffectiveHighestPosition(message.member);
      let sourceMember = message.mentions.members.first();
      let targetMember = message.mentions.members.at(1);
      if (!sourceMember && args[0]) {
        sourceMember = await message.guild.members.fetch(args[0]).catch(() => null);
      }
      if (!targetMember && args[1]) {
        targetMember = await message.guild.members.fetch(args[1]).catch(() => null);
      }
      if (!sourceMember || !targetMember) {
        return message.reply(
          `${emojis.error} ${t("admin.troles_specify", lang, { prefix: configProvider.get("PREFIX") })}`
        );
      }
      if (sourceMember.id === targetMember.id) {
        return message.reply(`${emojis.error} ${t("admin.troles_same", lang)}`);
      }
      if (!message.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return message.reply(`${emojis.error} ${t("admin.troles_no_perm", lang)}`);
      }
      const botHighestPos = message.guild.members.me.roles.highest.position;
      const rolesToTransfer = sourceMember.roles.cache.filter(role => {
        const isEveryone = role.id === message.guild.id;
        const isManaged = role.managed;
        const isHigherThanBot = role.position >= botHighestPos;
        const isHigherThanExec = !isOwner && role.position >= execEffPos;
        return !isEveryone && !isManaged && !isHigherThanBot && !isHigherThanExec;
      });
      if (rolesToTransfer.size === 0) {
        return message.reply(`${emojis.error} ${t("admin.troles_none", lang, { source: sourceMember })}`);
      }
      const statusMsg = await message.reply(`${emojis.loading} ${t("admin.troles_progress", lang, { count: rolesToTransfer.size, username: sourceMember.user.username })}`);
      try {
        const roleIds = Array.from(rolesToTransfer.keys());
        await targetMember.roles.add(roleIds, `Transfer from ${sourceMember.user.tag} by ${message.author.tag}`);
        await sourceMember.roles.remove(roleIds, `Transfer to ${targetMember.user.tag} by ${message.author.tag}`);
        await statusMsg.edit({
          content: `${emojis.success} ${t("admin.troles_done", lang, { dot: emojis.dot, source: sourceMember, target: targetMember, count: rolesToTransfer.size, roles: rolesToTransfer.map(r => `\`${r.name}\``).join(", ") })}`
        });
      } catch (err) {
        console.error("[T-Roles Error]", err);
        await statusMsg.edit(`${emojis.error} ${t("admin.troles_failed", lang, { error: err.message })}`);
      }
    } catch (error) {
      console.error("[T-Roles Global Error]", error);
      message.reply(`${emojis.error} ${t("admin.troles_unexpected", lang)}`);
    }
  },
};
