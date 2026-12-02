const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "untimeout")) {
      return;
    }
    const target =
      message.mentions.members.first() ||
      (args[0] &&
        (await message.guild.members.fetch(args[0]).catch(() => null)));
    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.untimeout_specify_user", lang, { prefix })}`
      );
    }
    if (
      getEffectiveHighestPosition(message.member) <= getEffectiveHighestPosition(target) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.untimeout_higher_role", lang)}`
      );
    }
    if (!target.isCommunicationDisabled()) {
      return message.reply(`${emojis.error} ${t("admin.untimeout_not_timedout", lang)}`);
    }
    await target.timeout(null);
    await message.reply(
      `${emojis.success} ${t("admin.untimeout_success", lang, { user: target.user.tag })}`
    );
  } catch (error) {
    console.error("Error in untimeout command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "untimeout",
  description: "إلغاء الإسكات عن عضو (Remove Timeout)",
  execute,
};
