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
const configProvider = require('../../../systems/core/configProvider');

async function handleApplySelect(interaction) {
  const value = interaction.values[0];

  const blacklistRole = configProvider.get("APPLY_BLACKLIST_ROLE_ID");
  if (blacklistRole && interaction.member.roles.cache.has(blacklistRole)) {
    return await interaction.reply({
      content: t('handlers.app_blacklisted', getBotLang(_cpI18n), { emoji: emojis.warning }),
      flags: MessageFlags.Ephemeral,
    });
  }

  if (value === "apply_admin") {
    const modal = new ModalBuilder()
      .setCustomId("apply:apply_admin")
      .setTitle(t('handlers.app_modal_admin_t', getBotLang(_cpI18n), { serverName: getBotLang(_cpI18n) === 'en' ? (_cpI18n.get('SERVER_NAME_EN') || 'Blood') : (_cpI18n.get('SERVER_NAME_AR') || 'بلود') }));

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("name_country")
          .setLabel(t('handlers.app_m_name_country', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("age")
          .setLabel(t('handlers.app_m_age', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("experience")
          .setLabel(t('handlers.app_m_exp', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("why")
          .setLabel(t('handlers.app_m_reason', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("links")
          .setLabel(t('handlers.app_m_link', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    await interaction.showModal(modal).catch((err) => {
      if (err.code !== 40060 && err.code !== 10062) throw err;
    });
  } else if (value === "apply_girls") {
    const modal = new ModalBuilder()
      .setCustomId("apply:apply_girls")
      .setTitle(t('handlers.app_modal_girl_t', getBotLang(_cpI18n), { serverName: getBotLang(_cpI18n) === 'en' ? (_cpI18n.get('SERVER_NAME_EN') || 'Blood') : (_cpI18n.get('SERVER_NAME_AR') || 'بلود') }));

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
          .setCustomId("links")
          .setLabel(t('handlers.app_m_girl_link', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    await interaction.showModal(modal).catch((err) => {
      if (err.code !== 40060 && err.code !== 10062) throw err;
    });
  } else if (value === "transfer") {
    const modal = new ModalBuilder()
      .setCustomId("apply:transfer")
      .setTitle(t('handlers.app_modal_tr_t', getBotLang(_cpI18n), { serverName: getBotLang(_cpI18n) === 'en' ? (_cpI18n.get('SERVER_NAME_EN') || 'Blood') : (_cpI18n.get('SERVER_NAME_AR') || 'بلود') }));

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("name")
          .setLabel(t('handlers.app_m_tr_name', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("age")
          .setLabel(t('handlers.app_m_age', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("from")
          .setLabel(t('handlers.app_m_tr_where', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("server_from")
          .setLabel(t('handlers.app_m_tr_srv', getBotLang(_cpI18n)))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    await interaction.showModal(modal).catch((err) => {
      if (err.code !== 40060 && err.code !== 10062) throw err;
    });
  }
}

module.exports = { handleApplySelect };
