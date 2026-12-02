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
  name: "banner",
  description: "عرض بانر المستخدم أو السيرفر",
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    try {
      let targetUser = message.author;
      if (args[0]) {
        if (args[0].toLowerCase() === "server") {
          const serverBanner = message.guild.bannerURL({
            size: 4096,
            dynamic: true,
          });
          if (!serverBanner) {
            return message.reply(`${emojis.error} ${t("general.banner_server_none", lang)}`);
          }
          const embed = new EmbedBuilder()
            .setTitle(t("general.banner_title", lang, { name: message.guild.name }))
            .setImage(serverBanner)
            .setColor("#2b2d31")
            .setFooter({
              text: t("general.requested_by", lang, { user: message.author.displayName }),
              iconURL: message.author.displayAvatarURL(),
            });
          return message.reply({ embeds: [embed] });
        }
        try {
          if (message.mentions.users.first()) {
            targetUser = message.mentions.users.first();
          } else if (/^\d+$/.test(args[0])) {
            targetUser = await client.users.fetch(args[0]);
          }
        } catch (error) {
        }
      } else if (message.reference) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          targetUser = repliedMsg.author;
        } catch (e) { }
      }
      const user = await client.users.fetch(targetUser.id, { force: true });
      if (!user.banner) {
        return message.reply(`${emojis.error} ${t("general.banner_user_none", lang)}`);
      }
      const bannerUrl = user.bannerURL({ size: 4096, dynamic: true });
      const embed = new EmbedBuilder()
        .setTitle(t("general.banner_title", lang, { name: user.displayName }))
        .setImage(bannerUrl)
        .setColor("#2b2d31")
        .setFooter({
          text: t("general.requested_by", lang, { user: message.author.displayName }),
          iconURL: message.author.displayAvatarURL(),
        });
      message.reply({ embeds: [embed] });
    } catch (error) {
      console.error("Error in banner command:", error);
      message.reply(`${emojis.error} ${t("general.banner_error", lang)}`);
    }
  },
};
