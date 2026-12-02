const { t, getBotLang } = require('../../utils/core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const emojis = require("../../data/emojis");
const { createAdsTicket } = require('../../systems/automation/adsSystem');
const { MessageFlags } = require("discord.js");
const AutoReply = require('../../models/automation/AutoReply');

async function handleAdsButtons(interaction) {
  const customId = interaction.customId;

  if (customId === "ads:create") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const channel = await createAdsTicket({
        guild: interaction.guild,
        user: interaction.user,
      });

      if (channel === "DUPLICATE") {
        await interaction.editReply({
          content: t('handlers.ads_already_open', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.editReply({
        content:
          t('handlers.ads_created', getBotLang(_cpI18n), { emoji: emojis.success, channel }),
        flags: MessageFlags.Ephemeral,
      });
    } catch (error) {
      console.error("Error creating ads ticket:", error);
      await interaction.editReply({
        content: `${emojis.error} Failed to create ticket.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  } else if (customId === "ads:prices") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      let doc = await AutoReply.findOne({ guildId: interaction.guild.id, trigger: { $regex: /اعلانات/i } });
      if (!doc) {
        doc = await AutoReply.findOne({ trigger: { $regex: /اعلانات/i } });
      }
      if (!doc) {
        doc = await AutoReply.findById("6a54ee1361c6969b54765ff5");
      }

      if (!doc) { 
        return await interaction.editReply({
          content: t('handlers.ads_prices_not_found', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        });
      }

      const fullText = doc.response;
      if (fullText.length <= 2000) {
        await interaction.editReply({
          content: fullText,
          flags: MessageFlags.Ephemeral,
        });
      } else {
        const chunks = fullText.match(/[\s\S]{1,1999}/g);
        await interaction.editReply({
          content: chunks[0],
          flags: MessageFlags.Ephemeral,
        });
        for (let i = 1; i < chunks.length; i++) {
          await interaction.followUp({
            content: chunks[i],
            flags: MessageFlags.Ephemeral,
          });
        }
      }
    } catch (error) {
      console.error("Error fetching ads prices:", error);
      await interaction.editReply({
        content: t('handlers.ads_prices_err', getBotLang(_cpI18n), { emoji: emojis.error }),
        flags: MessageFlags.Ephemeral,
      });
    }
  }
}

module.exports = { handleAdsButtons };
