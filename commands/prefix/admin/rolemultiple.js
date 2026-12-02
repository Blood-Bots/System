const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { logCommandUsage } = require('../../../utils/core/logger');
const { runMassRole } = require('../../../utils/features/massRoleRunner');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "role")) {
      return;
    }
    logCommandUsage(client, {
      user: message.author,
      commandName: "rolemultiple",
      channelName: message.channel.name,
      guildName: message.guild.name,
      args: args,
      type: "Prefix",
    });
    if (args.length < 3) {
      return message.reply(
        `${emojis.error} ${t("admin.rm_usage", lang, { prefix })}`
      );
    }
    const action = args[0].toLowerCase();
    const targetType = args[1].toLowerCase();
    if (!["give", "remove"].includes(action)) {
      return message.reply(`${emojis.error} ${t("admin.rm_action", lang)}`);
    }
    if (!["all", "humans", "bots"].includes(targetType)) {
      return message.reply(`${emojis.error} ${t("admin.rm_target", lang)}`);
    }
    let role = message.mentions.roles.first();
    if (!role) {
      const roleId = args[2].replace(/[<@&>]/g, "");
      role = message.guild.roles.cache.get(roleId);
    }
    if (!role) {
      return message.reply(`${emojis.error} ${t("admin.rm_role_not_found", lang)}`);
    }
    if (message.author.id !== message.guild.ownerId) {
      const execPos = getEffectiveHighestPosition(message.member);
      const rolePos = role.position;
      if (rolePos >= execPos) {
        return message.reply(
          `${emojis.error} ${t("admin.role_higher_than_user", lang)}`
        );
      }
    }
    if (role.managed) {
      return message.reply(`${emojis.error} ${t("admin.rm_role_managed", lang)}`);
    }
    const result = await runMassRole({
      guild: message.guild,
      executor: message.author,
      action,
      targetType,
      role,
      sendInitial: (payload) => message.reply(payload),
    });

    if (result.alreadyRunning) {
      return message.reply(`${emojis.error} ${t("admin.rm_already_running", lang)}`);
    }
    if (result.empty) {
      const noMembersText = action === "give"
        ? t("admin.rm_empty_give", lang)
        : t("admin.rm_empty_remove", lang);
      return message.reply(`${emojis.info} ${noMembersText}`);
    }
  } catch (error) {
    console.error("Error in rolemultiple command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "rolemultiple",
  description: "إعطاء أو إزالة رتبة من مجموعة من الأعضاء",
  aliases: ["rmultiple", "massrole"],
  execute,
};
