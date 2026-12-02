const { t, getBotLang } = require('../../utils/core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const { MessageFlags } = require("discord.js");
const emojis = require("../../data/emojis");
const { createStaffTicket } = require('../../systems/moderation/staffSystem');

async function handleStaffButtons(interaction) {
  const { customId, user } = interaction;

  if (customId === "staff:create") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const channel = await createStaffTicket({
        guild: interaction.guild,
        user: user,
      });

      if (channel === "DUPLICATE") {
        await interaction.editReply({
          content: t('handlers.staff_already_open', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.editReply({
        content: t('handlers.staff_created', getBotLang(_cpI18n), { emoji: emojis.success, channel }),
        flags: MessageFlags.Ephemeral,
      });
    } catch (error) {
      console.error("[StaffHandler] Error creating ticket:", error);
      await interaction.editReply({
        content: t('handlers.staff_err', getBotLang(_cpI18n), { emoji: emojis.error }),
      });
    }
    return true;
  }

  return false;
}

module.exports = {
  handleStaffButtons,
};
