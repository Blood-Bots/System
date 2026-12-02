const { PermissionFlagsBits } = require("discord.js");
const Giveaway = require('../../../models/features/Giveaway');
const { endGiveaway } = require('../../../utils/features/giveawayUtils');
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "gend",
  description: "إنهاء جيف اواي محدد (End Giveaway)",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return;
    }
    const lang = getBotLang(configProvider);
    const messageId = args[0];
    if (!messageId) {
      return message.reply(`${emojis.error} ${t("giveaway.specify_id", lang)}`);
    }
    const giveaway = await Giveaway.findOne({ messageId, guildId: message.guildId });
    if (!giveaway) {
      return message.reply(
        `${emojis.error} ${t("giveaway.not_found", lang)}`
      );
    }
    if (giveaway.ended) {
      return message.reply(`${emojis.error} ${t("giveaway.already_ended", lang)}`);
    }
    const ownerIds = configProvider.getArray("OWNER_ID");
    const isBypass = message.guild.ownerId === message.author.id || ownerIds.includes(message.author.id);

    if (giveaway.hostId !== message.author.id && !isBypass) {
      return message.reply(`${emojis.error} ${t("giveaway.not_host", lang)}`);
    }

    try {
      const success = await endGiveaway(client, giveaway, messageId);
      if (success) {
        console.log(`[GEND_DEBUG] Giveaway ${messageId} ended by ${message.author.tag} (ID: ${message.author.id}) via Prefix Command.`);
        await message.reply(`${emojis.success} ${t("giveaway.ended_success", lang)}`);
        
        const logChannelId = configProvider.get("LOG_CHANNEL_ID");
        if (logChannelId) {
          const logChannel = client.channels.cache.get(logChannelId);
          if (logChannel) {
            const { EmbedBuilder } = require("discord.js");
            const logEmbed = new EmbedBuilder()
              .setTitle(t("giveaway.gend_log_title", lang))
              .setColor("#ff0000")
              .addFields(
                { name: t("giveaway.gend_log_by", lang), value: `<@${message.author.id}>`, inline: true },
                { name: t("giveaway.gend_log_prize", lang), value: giveaway.prize, inline: true },
                { name: t("giveaway.gend_log_host", lang), value: `<@${giveaway.hostId}>`, inline: true }
              )
              .setTimestamp();
            await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
          }
        }
      } else {
        await message.reply(
          `${emojis.error} ${t("giveaway.gend_failed", lang)}`
        );
      }
    } catch (error) {
      console.error("Error ending giveaway:", error);
      await message.reply(`${emojis.error} ${t("giveaway.gend_error", lang)}`);
    }
  },
};
