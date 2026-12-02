const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.guild_only', lang)}`,
      });
    }
    if (!hasCommandAccess(interaction.member, "unban")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true,
      });
    }
    const userInput = interaction.options.getString("user_id");
    if (!userInput) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.unban_specify_id', lang, { prefix: '/' })}`,
      });
    }
    let targetId = userInput.replace(/[<@!>]/g, "");
    let userTag = null;
    if (!/^\d{17,20}$/.test(targetId)) {
      await interaction.deferReply();
      const bans = await interaction.guild.bans.fetch().catch(() => new Map());
      const bannedUser = bans.find(
        (ban) =>
          ban.user.username.toLowerCase() === userInput.toLowerCase() ||
          ban.user.tag.toLowerCase() === userInput.toLowerCase()
      );
      if (!bannedUser) {
        return interaction.editReply({
          content: `${emojis.error} ${t('admin.unban_not_found', lang)}`,
        });
      }
      targetId = bannedUser.user.id;
      userTag = bannedUser.user.tag;
    }
    try {
      const replyMethod = interaction.deferred ? "editReply" : "reply";
      await interaction.guild.members.unban(targetId);
      if (!userTag) {
        try {
          const user = await interaction.client.users.fetch(targetId);
          userTag = user.tag;
        } catch (e) {
          userTag = targetId;
        }
      }
      await interaction[replyMethod]({
        content: `${emojis.success} ${t('admin.unban_success', lang, { user: userTag })}`,
      });
    } catch (error) {
      const replyMethod = interaction.deferred ? "editReply" : "reply";
      if (error.code === 10026) {
        return interaction[replyMethod]({
          content: `${emojis.error} ${t('admin.unban_not_banned', lang)}`,
        });
      }
      throw error;
    }
  } catch (error) {
    console.error("Error in unban slash command:", error);
    const replyMethod =
      interaction.deferred || interaction.replied ? "editReply" : "reply";
    await interaction[replyMethod]({
      content: `${emojis.error} ${t('admin.cmd_error', lang)}`,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("unban")
  .setDescription("فك حظر عضو من السيرفر")
  .addStringOption((option) =>
    option
      .setName("user_id")
      .setDescription("ID المستخدم أو اسم المستخدم المراد فك حظره")
      .setRequired(true)
  );
module.exports = { slashExecute, data };
