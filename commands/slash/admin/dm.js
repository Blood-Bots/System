const { PermissionFlagsBits, SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true,
      });
    }
    if (!hasCommandAccess(interaction.member, "dm")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const targetUser = interaction.options.getUser("user");
    const messageContent = interaction.options.getString("message");
    const attachment = interaction.options.getAttachment("attachment");
    if (!messageContent && !attachment) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.dm_specify_user", lang, { prefix: "/" })}`,
        ephemeral: true,
      });
    }
    const sendOptions = {};
    if (messageContent) sendOptions.content = messageContent;
    if (attachment) sendOptions.files = [attachment];
    try {
      await targetUser.send(sendOptions);
      await interaction.reply({
        content: `${emojis.success} ${t("admin.dm_success", lang, { user: targetUser.tag })}`,
        ephemeral: true,
      });
    } catch (error) {
      if (error.code === 50007) {
        await interaction.reply({
          content: `${emojis.error} ${t("admin.dm_closed", lang)}`,
          ephemeral: true,
        });
      } else {
        await interaction.reply({
          content: `${emojis.error} ${t("admin.dm_error", lang)}`,
          ephemeral: true,
        });
      }
    }
  } catch (error) {
    console.error("Error in dm slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      ephemeral: true,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("dm")
  .setDescription("إرسال رسالة خاصة لعضو")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("العضو المراد إرسال الرسالة له")
      .setRequired(true)
  )
  .addStringOption((option) =>
    option.setName("message").setDescription("طتوى الرسالة").setRequired(false)
  )
  .addAttachmentOption((option) =>
    option
      .setName("attachment")
      .setDescription("صورة أو ملف")
      .setRequired(false)
  );
module.exports = { slashExecute, data };
