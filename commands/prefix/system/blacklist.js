const { PermissionFlagsBits } = require("discord.js");
const { addToBlacklist, isBlacklisted } = require('../../../systems/moderation/blacklistSystem');
const emojis = require("../../../data/emojis");
const { getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  name: "blacklist",
  description: "حظر عضو من استخدام البوت",
  async execute(client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return;
    }
    const lang = getBotLang(configProvider);
    const targetUser =
      message.mentions.users.first() ||
      (await client.users.fetch(args[0]).catch(() => null));
    if (!targetUser) {
      return message.reply(
        `${emojis.error} ${t("system.blacklist_specify_user", lang)}`
      );
    }
    const owners = configProvider.getArray("OWNER_ID") || [];
    if (owners.includes(targetUser.id)) {
      if (!owners.includes(message.author.id)) {
        addToBlacklist(message.author.id, client.user?.id || "SYSTEM", t("system.bl_owner_reason", lang), null);
      }
      return message.reply(t("system.bl_owner_reply", lang));
    }
    const blacklisted = await isBlacklisted(targetUser.id);
    if (blacklisted) {
      return message.reply(
        `${emojis.error} ${t("system.blacklist_already", lang)}`
      );
    }
    const targetMember = await message.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (targetMember) {
      const authorMember = message.member;
      if (
        getEffectiveHighestPosition(targetMember) >=
        getEffectiveHighestPosition(authorMember) &&
        message.author.id !== message.guild.ownerId
      ) {
        return message.reply(
          `${emojis.error} ${t("system.bl_higher_role", lang)}`
        );
      }
    }
    let duration = null;
    let reason = "No reason provided";
    if (args[1] && /^(\d+)([smhd])$/.test(args[1])) {
      duration = args[1];
      reason = args.slice(2).join(" ") || reason;
    } else {
      reason = args.slice(1).join(" ") || reason;
    }
    addToBlacklist(targetUser.id, message.author.id, reason, duration);
    try {
      const member = await message.guild.members
        .fetch(targetUser.id)
        .catch(() => null);
      if (member && member.voice.channel) {
        await member.voice.disconnect().catch(() => { });
      }
    } catch (e) { }
    message.reply(
      `${emojis.success} ${t("system.bl_added", lang, { user: targetUser.tag, duration: duration || t("system.bl_permanent", lang), reason })}`
    );
  },
};
