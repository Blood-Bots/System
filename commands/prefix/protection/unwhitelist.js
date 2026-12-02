const { ContainerBuilder, MessageFlags, StringSelectMenuBuilder } = require("discord.js");
const { isWhitelisted } = require("../../../systems/protection/guard");
const { protectionOptions } = require("../../../systems/protection/utils/protectionOptions");
const emojis = require('../../../data/emojis');
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "unwhitelist",
  description: "Remove a user or role from the protection whitelist.",
  usage: "$unwhitelist <user|role> [@target|ID]",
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

    if (!sub || !["user", "role"].includes(sub)) {
      return message.reply({ content: t("protection.unwl_usage", lang, { prefix }) }).catch(() => {});
    }

    const placeholder = sub === "user" ? t("protection.unwl_user_placeholder", lang) : t("protection.unwl_role_placeholder", lang);

    if (sub === "user") {
      const member = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
      if (!member) return message.reply({ content: `${emojis.error} ${t("protection.unwl_specify_user", lang)}` }).catch(() => {});

      const container = new ContainerBuilder()
        .addTextDisplayComponents((text) =>
          text.setContent(`${emojis.error} ${t("protection.unwl_remove_user", lang, { member, placeholder })}`)
        )
        .addSeparatorComponents((s) => s)
        .addActionRowComponents((row) =>
          row.setComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`unwhitelist-user-${member.id}`)
              .setPlaceholder(placeholder)
              .addOptions(protectionOptions)
          )
        );

      return message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }

    if (sub === "role") {
      const role = message.mentions.roles.first() || message.guild.roles.cache.get(args[1]);
      if (!role) return message.reply({ content: `${emojis.error} ${t("protection.unwl_specify_role", lang)}` }).catch(() => {});

      const container = new ContainerBuilder()
        .addTextDisplayComponents((text) =>
          text.setContent(`${emojis.error} ${t("protection.unwl_remove_role", lang, { role, placeholder })}`)
        )
        .addSeparatorComponents((s) => s)
        .addActionRowComponents((row) =>
          row.setComponents(
            new StringSelectMenuBuilder()
              .setCustomId(`unwhitelist-role-${role.id}`)
              .setPlaceholder(placeholder)
              .addOptions(protectionOptions)
          )
        );

      return message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    }
  },
};
