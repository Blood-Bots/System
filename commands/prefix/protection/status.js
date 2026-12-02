const { ContainerBuilder, MessageFlags } = require("discord.js");
const { isProtectionEnabled } = require("../../../systems/protection/guard");
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

const protections = [
  { key: "protection-banning",        label: "Banning Members" },
  { key: "protection-kicking",        label: "Kicking Members" },
  { key: "protection-pruningMembers", label: "Pruning Members" },
  { key: "protection-vanityUrl",      label: "Vanity URL" },
  { key: "protection-addingBots",     label: "Adding Bots" },
  { key: "protection-guild-name",         label: "Server Name" },
  { key: "protection-guild-icon",         label: "Server Icon" },
  { key: "protection-guild-banner",       label: "Server Banner" },
  { key: "protection-guild-inviteBanner", label: "Invite Banner" },
  { key: "protection-guild-settings",     label: "Server Settings" },
  { key: "protection-roles",              label: "Roles Protection" },
  { key: "protection-channles",           label: "Channels Protection" },
  { key: "protection-webhooks",           label: "Webhooks Protection" },
  { key: "protection-emojis",             label: "Emojis Protection" },
  { key: "protection-stickers",           label: "Stickers Protection" },
];

module.exports = {
  name: "status",
  description: "Display the current status of all protection systems.",
  usage: "$status",
  permission: "Administrator",
  category: "protection",

  async execute(client, message, args) {
    const lang = getBotLang(configProvider);
    if (!message.member.permissions.has("Administrator")) {
      return message.reply({ content: `${emojis.error} ${t("protection.status_admin_only", lang)}` }).catch(() => {});
    }

    const guildId = message.guild.id;
    let description = `${t("protection.status_title", lang, { guild: message.guild.name })}\n\n`;

    for (const p of protections) {
      const enabled = await isProtectionEnabled(guildId, p.key);
      const status = enabled ? t("protection.status_enabled", lang) : t("protection.status_disabled", lang);
      description += `• **${p.label}**: ${status}\n`;
    }

    description += `\n-# Requested by: ${message.author.tag}`;

    const container = new ContainerBuilder()
      .addTextDisplayComponents((text) => text.setContent(description.trim()));

    await message.reply({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
  },
};
