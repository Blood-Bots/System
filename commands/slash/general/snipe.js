const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require("discord.js");
const { getSnipe } = require('../../../utils/features/snipeCache');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

function sanitizeWebhookName(displayName, username) {
  let name = (displayName || username || "").trim();
  let cleaned = name.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\uFEFF\u0300-\u036F\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").trim();

  if (!cleaned || cleaned.length < 1 || /^(clyde|discord)$/i.test(cleaned)) {
    cleaned = (username || "").replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\uFEFF\u0300-\u036F\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").trim();
  }

  if (!cleaned || cleaned.length < 1 || /^(clyde|discord)$/i.test(cleaned)) {
    cleaned = "Deleted User";
  }

  return cleaned.slice(0, 80);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("snipe")
    .setDescription("عرض آخر رسالة تم حذفها في القناة"),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    let webhook;
    try {
      const sniped = getSnipe(interaction.channelId);
      if (!sniped) {
        return interaction.reply({
          content: `${emojis.error} ${t("general.snipe_none", lang)}`,
          ephemeral: true,
        });
      }

      const channel = interaction.channel;
      const me = interaction.guild?.members.me || await interaction.guild?.members.fetchMe().catch(() => null);
      const permissions = me && channel?.permissionsFor(me);
      const requiredPermissions = [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
      ];

      if (!channel || !channel.isTextBased() || channel.type === ChannelType.DM || !permissions?.has(requiredPermissions)) {
        return interaction.reply({
          content: `${emojis.error} ${t("general.snipe_need_perms", lang)}`,
          ephemeral: true,
        });
      }

      await interaction.deferReply({ ephemeral: true });

      const content = typeof sniped.content === "string" ? sniped.content : "";
      const files = Array.isArray(sniped.attachments)
        ? sniped.attachments.filter((url) => typeof url === "string" && /^https?:\/\//i.test(url))
        : [];

      if (!content && files.length === 0) {
        await interaction.editReply({
          content: `${emojis.error} ${t("general.snipe_no_recoverable", lang)}`,
        });
        return;
      }

      let sent = false;
      if (permissions.has(PermissionFlagsBits.ManageWebhooks)) {
        try {
          const webhookName = sanitizeWebhookName(sniped.author?.displayName, sniped.author?.username);
          webhook = await channel.createWebhook({
            name: webhookName,
            avatar: sniped.author?.avatarURL || undefined,
            reason: "Snipe command execution",
          });

          await webhook.send({
            content: content || undefined,
            files,
            allowedMentions: { parse: [], users: [], roles: [], repliedUser: false },
          });
          sent = true;
        } catch (whErr) {
          sent = false;
        }
      }

      if (!sent) {
        const authorName = sniped.author?.displayName || sniped.author?.username || "Deleted User";
        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({
            name: authorName,
            iconURL: sniped.author?.avatarURL || undefined,
          })
          .setDescription(content || t("general.snipe_empty_text", lang))
          .setFooter({ text: "Snipe Message" })
          .setTimestamp(sniped.timestamp || new Date());

        await channel.send({
          embeds: [embed],
          files,
        }).catch(() => {});
      }

      await interaction.editReply({
        content: `${emojis.success} ${t("general.snipe_restored", lang)}`,
      });
    } catch (error) {
      console.error("Error in snipe slash command:", error);
      const message = error?.code === 50013
        ? `${emojis.error} ${t("general.snipe_missing_perms", lang)}`
        : `${emojis.error} ${t("admin.cmd_error", lang)}`;

      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content: message }).catch(() => {});
      } else {
        await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
      }
    } finally {
      if (webhook) {
        await webhook.delete("Snipe command cleanup").catch(() => {});
      }
    }
  },
};
