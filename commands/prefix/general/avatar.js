const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "avatar",
  description: "عرض صورة المستخدم أو السيرفر",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    try {
      let user = message.author;
      if (args[0]) {
        if (args[0].toLowerCase() === "server") {
          const serverIcon = message.guild.iconURL({
            size: 4096,
            dynamic: true,
          });
          if (!serverIcon) {
            return message.reply(`${emojis.error} ${t("general.avatar_server_none", lang)}`);
          }
          const embed = new EmbedBuilder()
            .setTitle(t("general.avatar_title", lang, { name: message.guild.name }))
            .setImage(serverIcon)
            .setColor("#2b2d31")
            .setFooter({
              text: t("general.requested_by", lang, { user: message.author.displayName }),
              iconURL: message.author.displayAvatarURL(),
            });
          return message.reply({ embeds: [embed] });
        }
        try {
          if (message.mentions.users.first()) {
            user = message.mentions.users.first();
          } else if (/^\d+$/.test(args[0])) {
            user = await client.users.fetch(args[0]);
          }
        } catch (error) {
        }
      } else if (message.reference) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          user = repliedMsg.author;
        } catch (e) { }
      }
      const avatarUrl = user.displayAvatarURL({ size: 4096, dynamic: true });
      const embed = new EmbedBuilder()
        .setTitle(t("general.avatar_title", lang, { name: user.displayName }))
        .setImage(avatarUrl)
        .setColor("#2b2d31")
        .setFooter({
          text: t("general.requested_by", lang, { user: message.author.displayName }),
          iconURL: message.author.displayAvatarURL(),
        });
      message.reply({ embeds: [embed] });
    } catch (error) {
      console.error("Error in avatar command:", error);
      message.reply(`${emojis.error} ${t("general.avatar_error", lang)}`);
    }
  },
};
