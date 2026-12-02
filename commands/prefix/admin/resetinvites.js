const { PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const InviteJoin = require("../../../models/guild/InviteJoin");
const InviteStats = require("../../../models/guild/InviteStats");
const { primeGuildInvites } = require("../../../utils/inviteTracker");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

async function execute(client, message) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }

    if (!hasCommandAccess(message.member, "resetinvites")) {
      return;
    }

    const guildId = message.guild.id;

    const initialMsg = await message.reply(`${emojis.loading} ${t("admin.resetinvites_step1", lang)}`).catch(() => null);

    const joinResult = await InviteJoin.deleteMany({ guildId }).catch(e => {
        console.error("Error deleting InviteJoin:", e);
        return { deletedCount: 0 };
    });

    if (initialMsg) await initialMsg.edit(`${emojis.loading} ${t("admin.resetinvites_step2", lang)}`).catch(() => null);
    const statsResult = await InviteStats.deleteMany({ guildId }).catch(e => {
        console.error("Error deleting InviteStats:", e);
        return { deletedCount: 0 };
    });

    if (initialMsg) await initialMsg.edit(`${emojis.loading} ${t("admin.resetinvites_step3", lang)}`).catch(() => null);

    if (client.joinInviteData) client.joinInviteData.clear();
    if (client.inviteCache) client.inviteCache.delete(guildId);
    if (client.vanityUsesCache) client.vanityUsesCache.delete(guildId);

    await primeGuildInvites(client, message.guild).catch(() => { });

    const totalDeleted = (joinResult.deletedCount || 0) + (statsResult.deletedCount || 0);
    const finalContent = `${emojis.success} ${t("admin.resetinvites_done", lang, { count: totalDeleted })}`;

    if (initialMsg) {
      return initialMsg.edit(finalContent).catch(() => message.reply(finalContent));
    } else {
      return message.reply(finalContent);
    }
  } catch (error) {
    console.error("Error in resetinvites command:", error);
    return message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}

module.exports = {
  name: "resetinvites",
  description: "Reset لكل نظام الانفايتات (Admin Only)",
  execute,
};
