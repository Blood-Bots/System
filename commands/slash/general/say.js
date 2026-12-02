const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("say")
    .setDescription("إرسال رسالة بواسطة البوت / Send a message via the bot")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addStringOption(option =>
      option
        .setName("message")
        .setDescription("الرسالة المراد إرسالها / The message to send")
        .setRequired(false)
    )
    .addAttachmentOption(option =>
      option
        .setName("attachment")
        .setDescription("الصورة أو الملف المراد إرساله / The image or file to send")
        .setRequired(false)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const messageContent = interaction.options.getString("message");
      const attachment = interaction.options.getAttachment("attachment");
      if (!messageContent && !attachment) {
        return interaction.reply({
          content: `${emojis.error} ${t("general.say_missing", lang, { prefix: "/" })}`,
          ephemeral: true
        });
      }
      await interaction.reply({
        content: `${emojis.success} ${t("general.say_sending", lang)}`,
        ephemeral: true
      });
      const sendOptions = {};
      if (messageContent) {
        sendOptions.content = messageContent;
      }
      if (attachment) {
        sendOptions.files = [attachment];
      }
      await interaction.channel.send(sendOptions);
      await interaction.editReply({
        content: `${emojis.success} ${t("general.say_sent", lang)}`,
      });
    } catch (error) {
      console.error("Error in say slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("general.say_send_err", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("general.say_send_err", lang)}`, ephemeral: true });
      }
    }
  },
};
