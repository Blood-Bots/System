const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const emojis = require('../../../data/emojis');
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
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
    if (!hasCommandAccess(interaction.member, "lock")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true
      });
    }
    const channel = interaction.options.getChannel('channel') || interaction.channel;
    if (!channel.isTextBased()) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.text_only', lang)}`,
        ephemeral: true
      });
    }
    const everyonePerms = channel.permissionsFor(interaction.guild.roles.everyone);
    const canSend = everyonePerms.has(PermissionFlagsBits.SendMessages);
    if (!canSend) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.lock_already', lang)}`,
        ephemeral: true
      });
    }
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      SendMessages: false
    });
    await interaction.reply({
      content: `${emojis.success} ${t('admin.lock_success', lang, { channel: channel.toString() })}`,
      ephemeral: true
    });
  } catch (error) {
    console.error('Error in lock slash command:', error);
    await interaction.reply({
      content: `${emojis.error} ${t('admin.cmd_error', lang)}`,
      ephemeral: true
    });
  }
}
const data = new SlashCommandBuilder()
  .setName('lock')
  .setDescription('قفل قناة')
  .addChannelOption(option =>
    option.setName('channel')
      .setDescription('القناة (اختياري - إذا لم تحدد، يقفل القناة الحالية)')
      .setRequired(false)
  );
module.exports = { slashExecute, data };