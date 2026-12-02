const { ChannelType, SlashCommandBuilder } = require('discord.js');
const emojis = require('../../../data/emojis');
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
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
    if (!hasCommandAccess(interaction.member, "move")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true
      });
    }
    const target = interaction.options.getMember('user');
    const targetChannel = interaction.options.getChannel('channel');
    if (!target) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.move_specify_user', lang, { prefix: '/' })}`
      });
    }
    if (!target.voice.channel) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.voice_not_connected', lang)}`
      });
    }
    let finalChannel = targetChannel;
    if (!finalChannel) {
      if (interaction.member.voice.channel) {
        finalChannel = interaction.member.voice.channel;
      } else {
        return interaction.reply({
          content: `${emojis.error} ${t('admin.move_no_channel', lang, { prefix: '/' })}`
        });
      }
    }
    if (finalChannel.type !== ChannelType.GuildVoice) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.move_no_channel', lang, { prefix: '/' })}`
      });
    }
    await target.voice.setChannel(finalChannel);
    await interaction.reply({
      content: `${emojis.success} ${t('admin.move_success', lang, { user: target.user.tag, channel: finalChannel.name })}`
    });
  } catch (error) {
    console.error('Error in move slash command:', error);
    await interaction.reply({
      content: `${emojis.error} ${t('admin.cmd_error', lang)}`
    });
  }
}
const data = new SlashCommandBuilder()
  .setName('move')
  .setDescription('سحب عضو من قناة صوتية إلى أخرى')
  .addUserOption(option =>
    option.setName('user')
      .setDescription('العضو المراد سحبه')
      .setRequired(true)
  )
  .addChannelOption(option =>
    option.setName('channel')
      .setDescription('القناة الصوتية الهدف (اختياري - إذا لم تحدد، يسحب إلى قناتك)')
      .setRequired(false)
  );
module.exports = { slashExecute, data };