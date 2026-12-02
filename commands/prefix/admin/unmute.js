const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { TEXT_MUTED_ROLE_ID } = require("../../../config/rolePermissions");
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "unmute")) {
      return;
    }
    if (!TEXT_MUTED_ROLE_ID) {
      return message.reply(
        `${emojis.error} ${t("admin.mute_no_role_cfg", lang)}`
      );
    }
    const target =
      message.mentions.members.first() ||
      (args[0] && (await message.guild.members.fetch(args[0]).catch(() => null)));
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.unmute_specify_user", lang, { prefix })}`
      );
    }
    if (
      getEffectiveHighestPosition(target) >=
      getEffectiveHighestPosition(message.member) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.unmute_higher_role", lang)}`
      );
    }
    const mutedRole = await message.guild.roles
      .fetch(TEXT_MUTED_ROLE_ID)
      .catch(() => null);
    if (!mutedRole) {
      return message.reply(`${emojis.error} ${t("admin.mute_role_not_found", lang)}`);
    }
    const me = message.guild.members.me;
    if (!me) return message.reply(`${emojis.error} ${t("admin.mute_bot_member_err", lang)}`);
    if (me.roles.highest.position <= mutedRole.position) {
      return message.reply(
        `${emojis.error} ${t("admin.unmute_bot_lower", lang)}`
      );
    }
    if (!target.manageable) {
      return message.reply(`${emojis.error} ${t("admin.unmute_not_manageable", lang)}`);
    }
    if (!target.roles.cache.has(mutedRole.id)) {
      return message.reply(`${emojis.info} ${t("admin.unmute_not_muted", lang)}`);
    }
    await target.roles.remove(mutedRole, `Unmute (text) by ${message.author.tag}`);
    return message.reply(`${emojis.success} ${t("admin.unmute_success", lang, { user: target.user.tag })}`);
  } catch (error) {
    console.error("Error in unmute (text) command:", error);
    return message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "unmute",
  description: "فك ميوت شات (إزالة رول muted)",
  execute,
};
