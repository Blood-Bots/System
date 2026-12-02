const { t, getBotLang } = require('../../utils/core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const { MessageFlags } = require("discord.js");
const { buildNitroDashboard, badgeLevels } = require('../../utils/features/nitroUtils');
const emojis = require("../../data/emojis");

async function handleNitroSelect(interaction) {
  try {
    const targetUserId = interaction.customId.split(":")[1];
    const selectedLevelName = interaction.values[0];

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const client = interaction.client;
    let targetUser;
    try {
      targetUser = await client.users.fetch(targetUserId);
    } catch {
      return await interaction.editReply({
        content: t('handlers.nitro_no_user', getBotLang(_cpI18n), { emoji: emojis.error })
      });
    }

    const dashboard = await buildNitroDashboard(client, targetUser, interaction.guild);
    if (dashboard.error || !dashboard.nitroStart) {
      return await interaction.editReply({
        content: dashboard.error || t('handlers.nitro_fetch_err', getBotLang(_cpI18n), { emoji: emojis.error })
      });
    }

    const { nitroStart } = dashboard;
    const selectedLevel = badgeLevels.find(b => b.label === selectedLevelName);
    
    if (!selectedLevel) {
      return await interaction.editReply({
        content: t('handlers.nitro_badge_not_found', getBotLang(_cpI18n), { emoji: emojis.error })
      });
    }

    const targetDate = new Date(nitroStart);
    targetDate.setMonth(targetDate.getMonth() + selectedLevel.threshold);
    const unix = Math.floor(targetDate.getTime() / 1000);

    const replyMsg = 
      t('handlers.nitro_detail_msg', getBotLang(_cpI18n), { badgeEmoji: selectedLevel.emoji, badgeLabel: selectedLevel.label, userId: targetUserId, threshold: selectedLevel.threshold, unix, startUnix: Math.floor(nitroStart.getTime() / 1000) });

    await interaction.editReply({
      content: replyMsg
    });
  } catch (error) {
    console.error("[NitroHandler] Error:", error);
    const errorMsg = {
      content: t('handlers.nitro_err', getBotLang(_cpI18n), { emoji: emojis.error }),
      flags: MessageFlags.Ephemeral,
    };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(errorMsg);
    } else {
      await interaction.reply(errorMsg);
    }
  }
}

module.exports = {
  handleNitroSelect
};
