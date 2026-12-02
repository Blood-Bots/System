const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits, ChannelType } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "move")) {
      return;
    }
    const target =
      message.mentions.members.first() ||
      (args[0] &&
        (await message.guild.members.fetch(args[0]).catch(() => null)));
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.move_specify_user", lang, { prefix })}`
      );
    }
    if (!target.voice.channel) {
      return message.reply(`${emojis.error} ${t("admin.voice_not_connected", lang)}`);
    }
    let targetChannel = null;
    if (args[1]) {
      const channelMention = message.mentions.channels.first();
      if (channelMention && channelMention.type === ChannelType.GuildVoice) {
        targetChannel = channelMention;
      } else {
        const channelId = args[1].replace(/[<#>]/g, "");
        const channel = await message.guild.channels
          .fetch(channelId)
          .catch(() => null);
        if (channel && channel.type === ChannelType.GuildVoice) {
          targetChannel = channel;
        }
      }
    } else {
      if (message.member.voice.channel) {
        targetChannel = message.member.voice.channel;
      }
    }
    if (!targetChannel) {
      return message.reply(
        `${emojis.error} ${t("admin.move_no_channel", lang, { prefix })}`
      );
    }
    await target.voice.setChannel(targetChannel);
    await message.reply(
      `${emojis.success} ${t("admin.move_success", lang, { user: target.user.tag, channel: targetChannel.name })}`
    );
  } catch (error) {
    console.error("Error in move command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "move",
  description: "سحب عضو إلى الروم الصوتي الخاص بك",
  execute,
};
