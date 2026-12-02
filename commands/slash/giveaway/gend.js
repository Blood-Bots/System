const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const Giveaway = require('../../../models/features/Giveaway');
const { endGiveaway } = require('../../../utils/features/giveawayUtils');
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("gend")
    .setDescription("إنهاء جيف اواي محدد (End Giveaway)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName("message_id")
        .setDescription("آيدي رسالة الجيف اواي")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const messageId = interaction.options.getString("message_id");
    const giveaway = await Giveaway.findOne({ messageId, guildId: interaction.guildId });
    if (!giveaway) {
      return interaction.reply({
        content: `${emojis.error} ${t("giveaway.not_found", lang)}`,
        ephemeral: true,
      });
    }
    if (giveaway.ended) {
      return interaction.reply({
        content: `${emojis.error} ${t("giveaway.already_ended", lang)}`,
        ephemeral: true,
      });
    }
    const ownerIds = configProvider.getArray("OWNER_ID");
    const isBypass = interaction.guild.ownerId === interaction.user.id || ownerIds.includes(interaction.user.id);

    if (giveaway.hostId !== interaction.user.id && !isBypass) {
      return interaction.reply({
        content: `${emojis.error} ${t("giveaway.not_host", lang)}`,
        ephemeral: true,
      });
    }

    try {
      const success = await endGiveaway(interaction.client, giveaway, messageId);
      if (success) {
        console.log(`[GEND_DEBUG] Giveaway ${messageId} ended by ${interaction.user.tag} (ID: ${interaction.user.id}) via Slash Command.`);
        await interaction.reply({
          content: `${emojis.success} ${t("giveaway.ended_success", lang)}`,
          ephemeral: true,
        });

        const logChannelId = configProvider.get("LOG_CHANNEL_ID");
        if (logChannelId) {
          const logChannel = interaction.client.channels.cache.get(logChannelId);
          if (logChannel) {
            const { EmbedBuilder } = require("discord.js");
            const logEmbed = new EmbedBuilder()
              .setTitle(t("giveaway.gend_log_title", lang))
              .setColor("#ff0000")
              .addFields(
                { name: t("giveaway.gend_log_by", lang), value: `<@${interaction.user.id}>`, inline: true },
                { name: t("giveaway.gend_log_prize", lang), value: giveaway.prize, inline: true },
                { name: t("giveaway.gend_log_host", lang), value: `<@${giveaway.hostId}>`, inline: true }
              )
              .setTimestamp();
            await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
          }
        }
      } else {
        await interaction.reply({
          content: `${emojis.error} ${t("giveaway.gend_failed", lang)}`,
          ephemeral: true,
        });
      }
    } catch (error) {
      console.error("Error ending giveaway:", error);
      await interaction.reply({
        content: `${emojis.error} ${t("giveaway.gend_error", lang)}`,
        ephemeral: true,
      });
    }
  },
};
