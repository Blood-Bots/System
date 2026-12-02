const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  MessageFlags,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");

async function handleGirlsApplySelect(interaction) {
  const value = interaction.values[0];

  const blacklistRole = configProvider.get("APPLY_BLACKLIST_ROLE_ID") || configProvider.get("TICKET_BLACKLIST_ROLE_ID");
  if (blacklistRole && interaction.member.roles.cache.has(blacklistRole)) {
    return await interaction.reply({
      content: t('handlers.ga_blacklisted', getBotLang(_cpI18n), { emoji: emojis.warning }),
      flags: MessageFlags.Ephemeral,
    });
  }

  if (value === "girls_apply") {
    const modal = new ModalBuilder()
      .setCustomId("girls_apply:modal_apply")
      .setTitle(t('handlers.ga_m_apply_t', getBotLang(_cpI18n)));

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("details")
          .setLabel(t('handlers.app_m_girl_info', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("experience")
          .setLabel(t('handlers.ga_m_exp', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("links")
          .setLabel(t('handlers.app_m_girl_link', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    await interaction.showModal(modal).catch((err) => {
      if (err.code !== 40060 && err.code !== 10062) throw err;
    });
  } else if (value === "girls_verify") {
    const modal = new ModalBuilder()
      .setCustomId("girls_apply:modal_verify")
      .setTitle(t('handlers.ga_m_verify_t', getBotLang(_cpI18n)));

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("details")
          .setLabel(t('handlers.app_m_girl_info', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    await interaction.showModal(modal).catch((err) => {
      if (err.code !== 40060 && err.code !== 10062) throw err;
    });
  }
}

module.exports = { handleGirlsApplySelect };
