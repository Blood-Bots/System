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
    if (!hasCommandAccess(interaction.member, "nickname")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true
      });
    }
    const targetOption = interaction.options.getMember('user');
    const target = targetOption || interaction.member;
    const nickname = interaction.options.getString('nickname');
    const isSelf = target.id === interaction.user.id;
    if (!isSelf) {
      if (getEffectiveHighestPosition(interaction.member) <= getEffectiveHighestPosition(target) && interaction.user.id !== interaction.guild.ownerId) {
        return interaction.reply({
          content: `${emojis.error} ${t('admin.nick_higher_role', lang)}`
        });
      }
    }
    if (!target.manageable) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.nick_not_manageable', lang)}`
      });
    }
    if (nickname && nickname.length > 32) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.nick_too_long', lang)}`
      });
    }
    const newNickname = nickname?.trim() || null;
    await target.setNickname(newNickname, `Changed by ${interaction.user.tag}`);
    if (newNickname) {
      if (isSelf) {
        await interaction.reply({
          content: `${emojis.success} ${t('admin.nick_changed_self', lang, { nick: newNickname })}`
        });
      } else {
        await interaction.reply({
          content: `${emojis.success} ${t('admin.nick_changed_other', lang, { user: target.user.tag, nick: newNickname })}`
        });
      }
    } else {
      if (isSelf) {
        await interaction.reply({
          content: `${emojis.success} ${t('admin.nick_reset_self', lang)}`
        });
      } else {
        await interaction.reply({
          content: `${emojis.success} ${t('admin.nick_reset_other', lang, { user: target.user.tag })}`
        });
      }
    }
  } catch (error) {
    console.error('Error in nickname slash command:', error);
    await interaction.reply({
      content: `${emojis.error} ${t('admin.cmd_error', lang)}`
    });
  }
}
const data = new SlashCommandBuilder()
  .setName('nickname')
  .setDescription('تغيير لقبك أو لقب عضو في السيرفر')
  .addStringOption(option =>
    option.setName('nickname')
      .setDescription('اللقب الجديد (اتركه فارغاً لإعادة التعيين)')
      .setRequired(true)
      .setMaxLength(32)
  )
  .addUserOption(option =>
    option.setName('user')
      .setDescription('العضو المراد تغيير لقبه (اتركه فارغاً لتغيير لقبك)')
      .setRequired(false)
  );
module.exports = { slashExecute, data };
