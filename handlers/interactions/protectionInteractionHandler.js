const { t, getBotLang } = require('../../utils/core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const { ContainerBuilder, MessageFlags, StringSelectMenuBuilder } = require("discord.js");
const { protectionOptions, getSelectedProtections, allProtectionValues } = require("../../systems/protection/utils/protectionOptions");
const { isWhitelisted, setProtectionStateCache, clearWhitelistCache } = require("../../systems/protection/guard");
const { grantCommandPermissions, revokeCommandPermissions } = require("../../systems/protection/utils/commandPermissions");
const { formatCommandLabels, hasAdministrator } = require("../../systems/protection/utils/permissionMenu");

const ProtectionEnable = require("../../models/protection/ProtectionEnable");
const Whitelist = require("../../models/protection/Whitelist");
const emojis = require('../../data/emojis');

async function handleProtectionInteractions(interaction) {
  const customId = interaction.customId;

  if (customId === "choose-enable") {
    const isOwnerOrAllWhitelisted = await isWhitelisted(interaction.guild, interaction.user.id, "all");
    if (!isOwnerOrAllWhitelisted) {
      return interaction.reply({ content: `${emojis.error} يلزم أن تكون مالك السيرفر أو مضافاً في القائمة البيضاء الكاملة لاستخدام هذا الزر.`, flags: MessageFlags.Ephemeral });
    }

    const container = new ContainerBuilder()
      .addTextDisplayComponents((text) => text.setContent(t('handlers.prot_choose_enable', getBotLang(_cpI18n))))
      .addSeparatorComponents((s) => s)
      .addActionRowComponents((row) =>
        row.setComponents(
          new StringSelectMenuBuilder()
            .setCustomId("protection-enable")
            .setPlaceholder(t('handlers.prot_ph_enable', getBotLang(_cpI18n)))
            .addOptions(protectionOptions)
        )
      );

    await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    return true;
  }

  if (customId === "choose-disable") {
    const isOwnerOrAllWhitelisted = await isWhitelisted(interaction.guild, interaction.user.id, "all");
    if (!isOwnerOrAllWhitelisted) {
      return interaction.reply({ content: `${emojis.error} يلزم أن تكون مالك السيرفر أو مضافاً في القائمة البيضاء الكاملة لاستخدام هذا الزر.`, flags: MessageFlags.Ephemeral });
    }

    const container = new ContainerBuilder()
      .addTextDisplayComponents((text) => text.setContent(t('handlers.prot_choose_disable', getBotLang(_cpI18n))))
      .addSeparatorComponents((s) => s)
      .addActionRowComponents((row) =>
        row.setComponents(
          new StringSelectMenuBuilder()
            .setCustomId("protection-disable")
            .setPlaceholder(t('handlers.prot_ph_disable', getBotLang(_cpI18n)))
            .addOptions(protectionOptions)
        )
      );

    await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    return true;
  }

  if (customId === "protection-enable") {
    const guildId = interaction.guild.id;
    const isOwnerOrAllWhitelisted = await isWhitelisted(interaction.guild, interaction.user.id, "all");
    if (!isOwnerOrAllWhitelisted) {
      return interaction.reply({ content: t('handlers.prot_wl_req', getBotLang(_cpI18n), { emoji: emojis.error }), flags: MessageFlags.Ephemeral });
    }

    const value = interaction.values[0];
    const protections = getSelectedProtections(value);

    for (const type of protections) {
      await ProtectionEnable.findOneAndUpdate(
        { guild_id: guildId, protection_type: type },
        { enabled: true },
        { upsert: true, returnDocument: 'after' }
      );
      setProtectionStateCache(guildId, type, true);
    }

    await interaction.reply({ content: t('handlers.prot_enabled', getBotLang(_cpI18n), { emoji: emojis.success, shield: value }), flags: MessageFlags.Ephemeral });
    return true;
  }

  if (customId === "protection-disable") {
    const guildId = interaction.guild.id;
    const isOwnerOrAllWhitelisted = await isWhitelisted(interaction.guild, interaction.user.id, "all");
    if (!isOwnerOrAllWhitelisted) {
      return interaction.reply({ content: t('handlers.prot_wl_req', getBotLang(_cpI18n), { emoji: emojis.error }), flags: MessageFlags.Ephemeral });
    }

    const value = interaction.values[0];
    const protections = getSelectedProtections(value);

    for (const type of protections) {
      await ProtectionEnable.findOneAndUpdate(
        { guild_id: guildId, protection_type: type },
        { enabled: false },
        { upsert: true, returnDocument: 'after' }
      );
      setProtectionStateCache(guildId, type, false);
    }

    await interaction.reply({ content: t('handlers.prot_disabled', getBotLang(_cpI18n), { emoji: emojis.warning, shield: value }), flags: MessageFlags.Ephemeral });
    return true;
  }

  if (/^whitelist-(user|role)-\d+$/.test(customId)) {
    const guildId = interaction.guild.id;
    const isOwnerOrAllWhitelisted = await isWhitelisted(interaction.guild, interaction.user.id, "all");
    if (!isOwnerOrAllWhitelisted) {
      return interaction.reply({ content: t('handlers.prot_wl_req', getBotLang(_cpI18n), { emoji: emojis.error }), flags: MessageFlags.Ephemeral });
    }

    const parts = customId.split("-");
    const targetType = parts[1];
    const id = parts[2];
    const value = interaction.values[0];

    const protections = value === "full-protection"
      ? ["all"]
      : getSelectedProtections(value);

    for (const type of protections) {
      await Whitelist.findOneAndUpdate(
        { guild_id: guildId, entity_id: id, entity_type: targetType, protection_type: type },
        { enabled: true },
        { upsert: true, returnDocument: 'after' }
      );
      clearWhitelistCache();
    }

    const text = targetType === "user"
      ? t('handlers.prot_wl_added_user', getBotLang(_cpI18n), { emoji: emojis.success, id, shield: value })
      : t('handlers.prot_wl_added_role', getBotLang(_cpI18n), { emoji: emojis.success, id, shield: value });

    await interaction.reply({ content: text, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (/^unwhitelist-(user|role)-\d+$/.test(customId)) {
    const guildId = interaction.guild.id;
    const isOwnerOrAllWhitelisted = await isWhitelisted(interaction.guild, interaction.user.id, "all");
    if (!isOwnerOrAllWhitelisted) {
      return interaction.reply({ content: t('handlers.prot_wl_req', getBotLang(_cpI18n), { emoji: emojis.error }), flags: MessageFlags.Ephemeral });
    }

    const parts = customId.split("-");
    const targetType = parts[1];
    const id = parts[2];
    const value = interaction.values[0];

    const protections = value === "full-protection"
      ? ["all", "full-protection", ...allProtectionValues]
      : getSelectedProtections(value);

    for (const type of protections) {
      await Whitelist.findOneAndUpdate(
        { guild_id: guildId, entity_id: id, entity_type: targetType, protection_type: type },
        { enabled: false },
        { upsert: true, returnDocument: 'after' }
      );
      clearWhitelistCache();
    }

    const text = targetType === "user"
      ? t('handlers.prot_wl_rem_user', getBotLang(_cpI18n), { emoji: emojis.error, id, shield: value })
      : t('handlers.prot_wl_rem_role', getBotLang(_cpI18n), { emoji: emojis.error, id, shield: value });

    await interaction.reply({ content: text, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (/^permission-add-\d+$/.test(customId)) {
    if (!hasAdministrator(interaction.member)) {
      return interaction.reply({ content: t('handlers.prot_admin_req', getBotLang(_cpI18n), { emoji: emojis.error }), flags: MessageFlags.Ephemeral });
    }

    const userId = customId.split("-")[2];
    const commands = interaction.values;

    await grantCommandPermissions(interaction.guild.id, userId, commands);

    await interaction.reply({
      content: t('handlers.prot_perm_added', getBotLang(_cpI18n), { emoji: emojis.success, userId, cmds: formatCommandLabels(commands) }),
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  if (/^permission-remove-\d+$/.test(customId)) {
    if (!hasAdministrator(interaction.member)) {
      return interaction.reply({ content: t('handlers.prot_admin_req', getBotLang(_cpI18n), { emoji: emojis.error }), flags: MessageFlags.Ephemeral });
    }

    const userId = customId.split("-")[2];
    const commands = interaction.values;

    await revokeCommandPermissions(interaction.guild.id, userId, commands);

    await interaction.reply({
      content: t('handlers.prot_perm_removed', getBotLang(_cpI18n), { emoji: emojis.error, userId, cmds: formatCommandLabels(commands) }),
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  return false;
}

module.exports = { handleProtectionInteractions };
