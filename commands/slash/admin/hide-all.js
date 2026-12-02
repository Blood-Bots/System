const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.guild_only', lang)}`,
        ephemeral: true
      });
    }
    if (!hasCommandAccess(interaction.member, "hide-all")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true
      });
    }
    const channels = interaction.guild.channels.cache.filter(
      ch => ch.type !== 4 
    );
    if (channels.size === 0) {
      return interaction.reply({
        content: `${emojis.info} ${t('admin.hide_all_none', lang)}`,
        ephemeral: true
      });
    }
    await interaction.deferReply({ ephemeral: true });
    let hiddenCount = 0;
    let failedCount = 0;
    for (const channel of channels.values()) {
      try {
        await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
          ViewChannel: false
        });
        hiddenCount++;
      } catch (error) {
        console.error(`[Hide-All] Error hiding channel ${channel.id}:`, error);
        failedCount++;
      }
    }
    await interaction.editReply(
      `${emojis.success} ${t('admin.hide_all_done', lang)}\n` +
      `${emojis.success} ${t('admin.hide_all_count', lang, { count: hiddenCount })}\n` +
      (failedCount > 0 ? `${emojis.error} ${t('admin.hide_all_failed', lang, { count: failedCount })}` : '')
    );
  } catch (error) {
    console.error('Error in hide-all slash command:', error);
    await interaction.reply({
      content: `${emojis.error} ${t('admin.cmd_error', lang)}`,
      ephemeral: true
    });
  }
}
const data = new SlashCommandBuilder()
  .setName('hide-all')
  .setDescription('إخفاء جميع القنوات في السيرفر');
module.exports = { slashExecute, data };