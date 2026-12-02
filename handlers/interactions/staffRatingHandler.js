const { t, getBotLang } = require('../../utils/core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require("discord.js");
const emojis = require("../../data/emojis");
const StaffRating = require("../../models/tickets/StaffRating");
const logger = require("../../utils/core/logger");

async function handleStaffRatingButton(interaction) {
  try {
    const parts = interaction.customId.split(":");
    const rating = parseInt(parts[1], 10);
    const staffId = parts[2];
    const ticketNumber = parseInt(parts[3], 10) || 0;

    let staffName = "Staff";
    try {
      const staffUser = await interaction.client.users.fetch(staffId).catch(() => null);
      if (staffUser) staffName = staffUser.username;
    } catch (_) {}

    const starsStr = `${emojis.star}`.repeat(rating);

    await StaffRating.findOneAndUpdate(
      {
        userId: interaction.user.id,
        staffId: staffId,
        ticketNumber: ticketNumber
      },
      {
        $set: {
          rating: rating,
          staffName: staffName,
          userName: interaction.user.username,
        },
        $setOnInsert: {
          createdAt: new Date(),
        }
      },
      { upsert: true, returnDocument: 'after' }
    );

    const feedbackRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket_feedback:${staffId}:${ticketNumber}`)
        .setLabel(t('handlers.rate_comment_btn', getBotLang(_cpI18n)))
        .setStyle(ButtonStyle.Primary)
    );

    await interaction.update({
      content: `${starsStr}\n${emojis.success || '${emojis.success}'} **شكراً جزيلاً لتقييمك (${rating} ${emojis.star})!**\nتم تسجيل تقييمك بنجاح للإداري المسؤول. رأيك يهمنا دائماً لتطوير الخدمة.`,
      components: [feedbackRow]
    }).catch(() => {});

  } catch (err) {
    logger.error("STAFF_RATING", "Error handling staff rating button:", err);
    await interaction.reply({
      content: t('handlers.rate_err', getBotLang(_cpI18n), { emoji: emojis.error }),
      flags: MessageFlags.Ephemeral
    }).catch(() => {});
  }
}

async function handleStaffFeedbackButton(interaction) {
  try {
    const parts = interaction.customId.split(":");
    const staffId = parts[1];
    const ticketNumber = parts[2];

    const modal = new ModalBuilder()
      .setCustomId(`modal_ticket_feedback:${staffId}:${ticketNumber}`)
      .setTitle(t('handlers.rate_modal_title', getBotLang(_cpI18n)));

    const feedbackInput = new TextInputBuilder()
      .setCustomId("feedback_text")
      .setLabel(t('handlers.rate_modal_label', getBotLang(_cpI18n)))
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder(t('handlers.rate_modal_ph', getBotLang(_cpI18n)))
      .setMaxLength(500)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(feedbackInput));
    await interaction.showModal(modal);
  } catch (err) {
    logger.error("STAFF_RATING", "Error showing feedback modal:", err);
  }
}

async function handleStaffFeedbackModal(interaction) {
  try {
    const parts = interaction.customId.split(":");
    const staffId = parts[1];
    const ticketNumber = parseInt(parts[2], 10) || 0;
    const feedback = interaction.fields.getTextInputValue("feedback_text");

    let staffName = "Staff";
    try {
      const staffUser = await interaction.client.users.fetch(staffId).catch(() => null);
      if (staffUser) staffName = staffUser.username;
    } catch (_) {}

    await StaffRating.findOneAndUpdate(
      {
        userId: interaction.user.id,
        staffId: staffId,
        ticketNumber: ticketNumber
      },
      {
        $set: {
          feedback: feedback,
          staffName: staffName,
          userName: interaction.user.username,
        },
        $setOnInsert: {
          rating: 5,
          createdAt: new Date(),
        }
      },
      { upsert: true, returnDocument: 'after' }
    );

    await interaction.reply({
      content: t('handlers.rate_comment_saved', getBotLang(_cpI18n), { emoji: emojis.success }),
      flags: MessageFlags.Ephemeral
    }).catch(() => {});
  } catch (err) {
    logger.error("STAFF_RATING", "Error saving feedback modal:", err);
  }
}

module.exports = {
  handleStaffRatingButton,
  handleStaffFeedbackButton,
  handleStaffFeedbackModal
};

