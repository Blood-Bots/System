const { ContainerBuilder, MessageFlags } = require("discord.js");
const { COMMAND_CONFIG } = require("../../../systems/protection/utils/commandConfig");
const {
  listCommandPermissions,
  getUserCommandPermissions,
} = require("../../../systems/protection/utils/commandPermissions");
const { buildPermissionMenuPayload } = require("../../../systems/protection/utils/permissionMenu");
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  name: "permission",
  aliases: ["perm"],
  description: "Manage who can use moderation commands.",
  usage: "$permission <add|remove|list> [@user]",
  permission: "Administrator",
  category: "config",

  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";
    if (!message.member.permissions.has("Administrator")) {
      return message.reply({ content: `${emojis.error} ${t("system.perm_admin_only", lang)}` }).catch(() => {});
    }

    const sub = args[0]?.toLowerCase();
    const guildId = message.guild.id;

    if (!sub || !["add", "remove", "list"].includes(sub)) {
      return message.reply({ content: t("system.perm_usage", lang, { prefix }) }).catch(() => {});
    }

    if (sub === "list") {
      const rows = await listCommandPermissions(guildId);

      if (!rows.length) {
        return message.reply({ content: `${emojis.info} ${t("system.perm_empty", lang)}` }).catch(() => {});
      }

      const grouped = new Map();
      for (const row of rows) {
        if (!grouped.has(row.user_id)) grouped.set(row.user_id, []);
        const label = COMMAND_CONFIG[row.command]?.label || row.command;
        grouped.get(row.user_id).push(label);
      }

      let body = t("admin.perm_list_header", lang, { guild: message.guild.name });
      for (const [userId, commands] of grouped) {
        body += `> <@${userId}> — \`${commands.join(", ")}\`\n`;
      }

      const container = new ContainerBuilder()
        .addTextDisplayComponents((text) => text.setContent(body.trim()));

      return message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }

    const member = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
    if (!member) {
      return message.reply({ content: `${emojis.error} ${t("admin.perm_specify_member", lang)}` }).catch(() => {});
    }

    if (sub === "add") {
      const payload = buildPermissionMenuPayload(guildId, member.id, "add");
      return message.reply(payload).catch(() => {});
    }

    const userCommands = await getUserCommandPermissions(guildId, member.id);
    if (!userCommands.length) {
      return message.reply({ content: `${emojis.info} ${t("admin.perm_user_none", lang, { userId: member.id })}` }).catch(() => {});
    }

    const payload = buildPermissionMenuPayload(guildId, member.id, "remove", userCommands);
    return message.reply(payload).catch(() => {});
  },
};
