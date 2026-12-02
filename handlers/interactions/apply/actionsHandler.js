const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');

async function handleApplyActions(interaction) {
  const APPLY_ROLES = configProvider.getArray("APPLY_ROLES");

  const mgmtRoles = configProvider.getArray("APPLY_MANAGEMENT_ROLE_ID");
  for (const role of mgmtRoles) {
    if (role && !APPLY_ROLES.includes(role)) {
      APPLY_ROLES.push(role);
    }
  }

  const isStaff = interaction.member.roles.cache.some((role) =>
    APPLY_ROLES.includes(role.id)
  );

  if (
    !isStaff &&
    !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
  ) {
    await interaction.reply({
      content: t('handlers.app_actions_staff_only', getBotLang(_cpI18n), { emoji: emojis.error }),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const value = interaction.values[0];
  const menuResponses = require("../../../data/applyMenuResponses");
  const selectedOption = menuResponses.find((opt) => opt.value === value);

  if (value === "rename") {
    const modal = new ModalBuilder()
      .setCustomId("apply:rename_modal")
      .setTitle(t('handlers.app_rename_title', getBotLang(_cpI18n)));

    const nameInput = new TextInputBuilder()
      .setCustomId("apply:rename_input")
      .setLabel(t('handlers.tkt_rename_label', getBotLang(_cpI18n)))
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(100);

    const firstActionRow = new ActionRowBuilder().addComponents(nameInput);
    modal.addComponents(firstActionRow);

    await interaction.showModal(modal).catch((err) => {
      if (err.code !== 40060 && err.code !== 10062) throw err;
    });
    return;
  }

  if (value === "add") {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferUpdate().catch((err) => {
        if (err.code !== 40060 && err.code !== 10062) throw err;
      });
    }

    const prefix = configProvider.get("PREFIX") || "$";
    await interaction.followUp({
      content: t('handlers.tkt_add_hint', getBotLang(_cpI18n), { emoji: emojis.error, prefix }),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (selectedOption && selectedOption.response) {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferUpdate().catch((err) => {
        if (err.code !== 40060 && err.code !== 10062) throw err;
      });
    }

    await interaction.followUp({
      content: selectedOption.response,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferUpdate().catch((err) => {
      if (err.code !== 40060 && err.code !== 10062) throw err;
    });
  }
}

module.exports = { handleApplyActions };
