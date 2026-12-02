const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const { MessageFlags, EmbedBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');

async function handleApplyModals(interaction) {
  const { createApplyTicket } = require('../../../systems/tickets/applySystem');
  let rawCategoryId;
  if (interaction.customId === "apply:apply_girls") {
    rawCategoryId = configProvider.get("GIRLS_APPLY_CATEGORY_ID") || configProvider.get("CATEGORY_ID");
  } else {
    rawCategoryId = configProvider.get("APPLY_CATEGORY_ID") || configProvider.get("CATEGORY_ID");
  }

  const APPLY_CATEGORY_ID = rawCategoryId 
    ? String(Array.isArray(rawCategoryId) ? rawCategoryId[0] : rawCategoryId).trim() 
    : null;

  if (interaction.customId === "apply:rename_modal") {
    const newName = interaction.fields.getTextInputValue(
      "apply:rename_input"
    );
    try {
      if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
      }
      await interaction.channel.setName(newName);
      try {
        const { saveTicket, getTicketData } = require('../../../systems/tickets/ticketSystem');
        const currentTicket = await getTicketData(interaction.channel);
        if (currentTicket) {
          await saveTicket(interaction.channel.id, { ...currentTicket, renamed: true });
        }
      } catch (_) {}
      await interaction.editReply({
        content: t('handlers.app_renamed_ok', getBotLang(_cpI18n), { emoji: emojis.success, name: newName }),
      });
    } catch (error) {
      console.error(error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({
          content: t('handlers.app_rename_err', getBotLang(_cpI18n), { emoji: emojis.error }),
        }).catch(() => {});
      } else {
        await interaction.reply({
          content: t('handlers.app_rename_err', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        }).catch(() => {});
      }
    }
    return true;
  }

  if (
    ["apply:apply_admin", "apply:transfer", "apply:apply_girls"].includes(
      interaction.customId
    )
  ) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    
    let type = "Admin";
    let fields = [];
    if (interaction.customId === "apply:apply_admin") {
      type = t('handlers.app_type_admin', getBotLang(_cpI18n));
      fields = [
        {
          name: t('handlers.app_f_name_country', getBotLang(_cpI18n), { emoji: emojis.user }),
          value: interaction.fields.getTextInputValue("name_country"),
        },
        {
          name: t('handlers.app_f_age', getBotLang(_cpI18n), { emoji: emojis.age }),
          value: interaction.fields.getTextInputValue("age"),
        },
        {
          name: t('handlers.app_f_exp', getBotLang(_cpI18n), { emoji: emojis.experience }),
          value: interaction.fields.getTextInputValue("experience"),
        },
        {
          name: t('handlers.app_f_reason', getBotLang(_cpI18n), { emoji: emojis.reason }),
          value: interaction.fields.getTextInputValue("why"),
        },
        {
          name: t('handlers.app_f_link', getBotLang(_cpI18n), { emoji: emojis.link }),
          value: interaction.fields.getTextInputValue("links"),
        },
      ];
    } else if (interaction.customId === "apply:apply_girls") {
      type = t('handlers.app_type_girls', getBotLang(_cpI18n));
      fields = [
        {
          name: t('handlers.app_f_girl_info', getBotLang(_cpI18n), { emoji: emojis.user }),
          value: interaction.fields.getTextInputValue("details"),
        },
        {
          name: t('handlers.app_f_girl_link', getBotLang(_cpI18n), { emoji: emojis.link }),
          value: interaction.fields.getTextInputValue("links"),
        },
      ];
    } else if (interaction.customId === "apply:transfer") {
      type = t('handlers.app_type_transfer', getBotLang(_cpI18n));
      fields = [
        {
          name: t('handlers.app_f_tr_name', getBotLang(_cpI18n), { emoji: emojis.user }),
          value: interaction.fields.getTextInputValue("name"),
        },
        {
          name: `${emojis.age} عمرك`,
          value: interaction.fields.getTextInputValue("age"),
        },
        {
          name: t('handlers.app_f_tr_where', getBotLang(_cpI18n), { emoji: emojis.country2 }),
          value: interaction.fields.getTextInputValue("from"),
        },
        {
          name: t('handlers.app_f_tr_srv', getBotLang(_cpI18n), { emoji: emojis.server }),
          value: interaction.fields.getTextInputValue("server_from"),
        },
      ];
    }

    const embed = new EmbedBuilder()
      .setTitle(t('handlers.app_embed_title', getBotLang(_cpI18n), { emoji: emojis.inbox, type }))
      .setDescription(t('handlers.app_embed_desc', getBotLang(_cpI18n), { user: interaction.user }))
      .setColor("Blue")
      .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
      .setImage("attachment://adara.png")
      .setTimestamp();

    fields.forEach((f) =>
      embed.addFields({ 
        name: f.name || t('handlers.app_unspecified', getBotLang(_cpI18n)), 
        value: f.value || t('handlers.app_none', getBotLang(_cpI18n)), 
        inline: false 
      })
    );

    try {
      const channel = await createApplyTicket({
        guild: interaction.guild,
        user: interaction.user,
        applyType: type,
        categoryId: APPLY_CATEGORY_ID,
        initialEmbeds: [embed],
      });

      if (channel === "DUPLICATE") {
        await interaction.editReply({
          content: t('handlers.app_already_open', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        });
        return true;
      }

      await interaction.editReply({
        content: t('handlers.app_sent_ok', getBotLang(_cpI18n), { emoji: emojis.success, channel }),
        flags: MessageFlags.Ephemeral,
      });
    } catch (error) {
      console.error("[ApplyHandler] Error:", error);
      await interaction.editReply({
        content: t('handlers.app_create_err', getBotLang(_cpI18n), { emoji: emojis.error, err: error.message }),
      });
    }
    return true;
  }
}

module.exports = { handleApplyModals };
