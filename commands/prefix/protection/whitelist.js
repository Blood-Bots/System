const { ContainerBuilder, MessageFlags, StringSelectMenuBuilder } = require("discord.js");
const { isWhitelisted } = require("../../../systems/protection/guard");
const { protectionOptions } = require("../../../systems/protection/utils/protectionOptions");
const Whitelist = require("../../../models/protection/Whitelist");
const emojis = require('../../../data/emojis');
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

const protectionLabels = Object.fromEntries(
  protectionOptions
    .filter((option) => option.value !== "full-protection")
    .map((option) => [option.value, option.label])
);

module.exports = {
  name: "whitelist",
  description: "Add a user or role to the protection whitelist, or list all whitelisted entries.",
  usage: "$whitelist <user|role|list> [@target|ID]",
  permission: "Administrator",
  category: "protection",

  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    const prefix = configProvider.get("PREFIX") || "$";
    const isOwnerOrAllWhitelisted = await isWhitelisted(message.guild, message.author.id, "all");
    if (!isOwnerOrAllWhitelisted) {
      return message.reply({ content: `${emojis.error} ${t("protection.owner_or_all_wl", lang)}` }).catch(() => {});
    }

    const sub = args[0]?.toLowerCase();

    if (!sub || !["list", "user", "role"].includes(sub)) {
      return message.reply({ content: t("protection.wl_usage", lang, { prefix }) }).catch(() => {});
    }

    if (sub === "list") {
      const guildId = message.guild.id;

      const rows = await Whitelist.find({ guild_id: guildId, enabled: true }).sort({ entity_type: 1, entity_id: 1 });

      if (rows.length === 0) {
        return message.reply({ content: `${emojis.info} ${t("protection.wl_empty", lang)}` }).catch(() => {});
      }

      const users = rows.filter((r) => r.entity_type === "user");
      const roles = rows.filter((r) => r.entity_type === "role");

      function groupByEntity(list) {
        const map = new Map();
        for (const row of list) {
          if (!map.has(row.entity_id)) map.set(row.entity_id, []);
          const label = (row.protection_type === "all" || row.protection_type === "full-protection")
            ? t("protection.wl_full_label", lang)
            : (protectionLabels[row.protection_type] || row.protection_type);
          map.get(row.entity_id).push(label);
        }
        return map;
      }

      const userMap = groupByEntity(users);
      const roleMap = groupByEntity(roles);

      let description = t("protection.wl_list_title", lang, { guild: message.guild.name });

      if (userMap.size > 0) {
        description += t("protection.wl_users_header", lang, { emoji: emojis.user });
        for (const [userId, types] of userMap) {
          description += `> <@${userId}> — \`${types.join(", ")}\`\n`;
        }
        description += "\n";
      }

      if (roleMap.size > 0) {
        description += t("protection.wl_roles_header", lang);
        for (const [roleId, types] of roleMap) {
          description += `> <@&${roleId}> — \`${types.join(", ")}\`\n`;
        }
      }

      description += t("protection.wl_by", lang, { user: message.author.tag });

      const container = new ContainerBuilder()
        .addTextDisplayComponents((text) => text.setContent(description.trim()));

      return message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }

    const placeholder = sub === "user" ? t("protection.wl_user_placeholder", lang) : t("protection.wl_role_placeholder", lang);

    if (sub === "user") {
      const member = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
      if (!member) return message.reply({ content: `${emojis.error} ${t("protection.wl_specify_user", lang)}` }).catch(() => {});

      const container = new ContainerBuilder()
        .addTextDisplayComponents((text) => text.setContent(t("protection.wl_add_user", lang, { member, placeholder })))
        .addSeparatorComponents((s) => s)
        .addActionRowComponents((row) =>
          row.setComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`whitelist-user-${member.id}`)
              .setPlaceholder(placeholder)
              .addOptions(protectionOptions)
          )
        );

      return message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }

    if (sub === "role") {
      const role = message.mentions.roles.first() || message.guild.roles.cache.get(args[1]);
      if (!role) return message.reply({ content: `${emojis.error} ${t("protection.wl_specify_role", lang)}` }).catch(() => {});

      const container = new ContainerBuilder()
        .addTextDisplayComponents((text) => text.setContent(t("protection.wl_add_role", lang, { role, placeholder })))
        .addSeparatorComponents((s) => s)
        .addActionRowComponents((row) =>
          row.setComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`whitelist-role-${role.id}`)
              .setPlaceholder(placeholder)
              .addOptions(protectionOptions)
          )
        );

      return message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }
  },
};
