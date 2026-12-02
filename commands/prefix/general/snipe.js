const { getSnipe } = require('../../../utils/features/snipeCache');
const emojis = require("../../../data/emojis");
const { PermissionFlagsBits, EmbedBuilder } = require("discord.js");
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
  name: "snipe",
  description: "عرض آخر رسالة تم حذفها في القناة",
  execute: async (client, message, args) => {
    try {
      const sniped = getSnipe(message.channelId);
      if (!sniped) {
        return message.reply(`${emojis.error} ${t("general.snipe_none", getBotLang(configProvider))}`);
      }

      const files = Array.isArray(sniped.attachments)
        ? sniped.attachments.filter((url) => typeof url === "string" && /^https?:\/\//i.test(url))
        : [];

      const canManageWebhooks = message.guild.members.me?.permissions.has(PermissionFlagsBits.ManageWebhooks);
      let webhookCreated = false;

      if (canManageWebhooks) {
        try {
          const webhookName = sanitizeWebhookName(sniped.author?.displayName, sniped.author?.username);
          const webhook = await message.channel.createWebhook({
            name: webhookName,
            avatar: sniped.author?.avatarURL || undefined,
            reason: "Snipe command execution",
          });
          webhookCreated = true;

          await webhook.send({
            content: sniped.content || undefined,
            files: files,
            allowedMentions: { parse: ['users'], roles: [] },
          });
          webhook.delete().catch(() => {});
        } catch (whErr) {
          webhookCreated = false;
        }
      }

      if (!webhookCreated) {
        const authorName = sniped.author?.displayName || sniped.author?.username || "Deleted User";
        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setAuthor({
            name: authorName,
            iconURL: sniped.author?.avatarURL || undefined,
          })
          .setDescription(sniped.content || t("general.snipe_empty_text", lang))
          .setFooter({ text: "Snipe Message" })
          .setTimestamp(sniped.timestamp || new Date());

        await message.channel.send({
          embeds: [embed],
          files: files,
        }).catch(() => {});
      }

      if (message.deletable) await message.delete().catch(() => {});
    } catch (error) {
      if (error && error.message && (error.message.includes("fetch failed") || error.message.includes("EAI_AGAIN") || error.code === "UND_ERR_CONNECT_TIMEOUT")) {
        message.reply(`${emojis.error} ${t("general.snipe_fetch_err", lang)}`).catch(() => {});
      } else {
        console.error("Error in snipe command:", error);
        message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`).catch(() => {});
      }
    }
  },
};
