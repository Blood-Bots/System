const { PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { parseWhoArgs, resolveTargetUser, sendWhoResult } = require("../../../utils/features/whoLookup");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  name: "who",
  description: "عرض سجل الإجراءات التأديبية لأي عضو (بان، طرد، تايم أوت، رتب، إنذارات، سجن)",
  aliases: ["مين", "من"],
  usage: "<الإجراء (اختياري)> <المنشن / الأيدي / اليوزر>",
  permissions: [
    PermissionFlagsBits.ViewAuditLog,
    PermissionFlagsBits.ModerateMembers,
    PermissionFlagsBits.ManageMessages,
    PermissionFlagsBits.BanMembers
  ],

  execute: async (client, message, args) => {
    if (!message.guild) return;
    const lang = getBotLang(configProvider);

    if (!hasCommandAccess(message.member, "who")) {
      return message.reply(`${emojis.error} ${t("moderation.who_no_perm", lang)}`);
    }

    const { action, userQuery } = parseWhoArgs(args);

    if (!userQuery) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(t("moderation.who_help_title", lang))
        .setDescription(
          t("moderation.who_help_desc", lang, { prefix: message.content.charAt(0) })
        )
        .setFooter({ text: `${configProvider.get("SERVER_NAME_EN") || "Blood"} Moderation System • ${message.guild.name}` });

      return message.reply({ embeds: [helpEmbed] });
    }

    const targetUser = await resolveTargetUser(message.guild, userQuery);
    if (!targetUser) {
      return message.reply(`${emojis.error} ${t("moderation.who_user_not_found", lang)}`);
    }

    try {
      await sendWhoResult({
        message,
        guild: message.guild,
        targetUser,
        action
      });
    } catch (error) {
      const logger = require("../../../utils/core/logger");
      logger.error("WHO_COMMAND", "Error executing who lookup", error);
      return message.reply(`${emojis.error} ${t("moderation.who_fetch_error", lang)}`);
    }
  }
};
