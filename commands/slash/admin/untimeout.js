const { SlashCommandBuilder } = require('discord.js');
const emojis = require('../../../data/emojis');
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.guild_only', lang)}`
      });
    }
    if (!hasCommandAccess(interaction.member, "untimeout")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true
      });
    }
    const target = interaction.options.getMember('user');
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.untimeout_specify_user', lang, { prefix: '/' })}`
      });
    }
    if (getEffectiveHighestPosition(interaction.member) <= getEffectiveHighestPosition(target) && interaction.user.id !== interaction.guild.ownerId) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.untimeout_higher_role', lang)}`
      });
    }
    if (!target.isCommunicationDisabled()) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.untimeout_not_timedout', lang)}`
      });
    }
    await target.timeout(null);
    await interaction.reply({
      content: `${emojis.success} ${t('admin.untimeout_success', lang, { user: target.user.tag })}`
    });
  } catch (error) {
    console.error('Error in untime slash command:', error);
    await interaction.reply({
      content: `${emojis.error} ${t('admin.cmd_error', lang)}`
    });
  }
}
const data = new SlashCommandBuilder()
  .setName('untimeout')
  .setDescription('إلغاء تايم آوت عضو')
  .addUserOption(option =>
    option.setName('user')
      .setDescription('العضو المراد إلغاء تايم آوته')
      .setRequired(true)
  );
module.exports = { slashExecute, data };