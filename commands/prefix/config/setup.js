const { ContainerBuilder, MessageFlags, ButtonBuilder } = require("discord.js");
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  name: "setup",
  description: "Open the protection setup panel (enable/disable shields).",
  usage: "$setup",
  permission: "Administrator",
  category: "config",

  async execute(client, message) {
    const lang = getBotLang(configProvider);
    if (!message.member.permissions.has("Administrator")) {
      return message.reply({ content: `${emojis.error} ${t("system.perm_admin_only", lang)}` }).catch(() => {});
    }

    const description = 
      `${t("protection.setup_title", lang)}\n\n` +
      `${t("protection.setup_desc", lang)}`;

    const container = new ContainerBuilder()
      .addTextDisplayComponents((text) =>
        text.setContent(description)
      )
      .addSeparatorComponents((s) => s)
      .addActionRowComponents((row) =>
        row.setComponents(
          new ButtonBuilder()
            .setCustomId("choose-enable")
            .setLabel(t("protection.setup_enable_btn", lang))
            .setStyle("Success"),
          new ButtonBuilder()
            .setCustomId("choose-disable")
            .setLabel(t("protection.setup_disable_btn", lang))
            .setStyle("Danger")
        )
      );

    await message.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    }).catch(() => {});
  },
};
