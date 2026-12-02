const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const emojis = require("../../../data/emojis");
const path = require("path");
const fs = require("fs");
const { BLACKLISTED_CHANNELS } = require("../../../config/rolePermissions");
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
const cooldowns = new Map();
const COOLDOWN_DURATION = 2 * 60 * 1000; 
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    const owners = configProvider.getArray("OWNER_ID");
    const isOwner = owners.includes(message.author.id);
    const blacklistedChannels = configProvider.getArray("BLACKLISTED_CHANNELS");
    const isChannelBlacklisted = blacklistedChannels.includes(message.channelId) || BLACKLISTED_CHANNELS.includes(message.channelId);
    if (isChannelBlacklisted && !isOwner) {
      return message.reply(
        `${emojis.error} ${t("admin.come_blacklisted_channel", lang)}`
      );
    }
    if (message.reference) {
      return message.reply(
        `${emojis.error} ${t("admin.come_no_reply", lang)}`
      );
    }
    if (cooldowns.has(message.author.id) && !isOwner) {
      const expirationTime =
        cooldowns.get(message.author.id) + COOLDOWN_DURATION;
      if (Date.now() < expirationTime) {
        const timeLeft = (expirationTime - Date.now()) / 1000;
        return message.reply(
          `${emojis.error} ${t("admin.come_cooldown", lang, { seconds: timeLeft.toFixed(1) })}`
        );
      }
    }
    if (!isOwner) {
      cooldowns.set(message.author.id, Date.now());
    }
    const comeRoles = configProvider.getArray("COME_ROLE_ID");
    const hasComeRole = comeRoles.length > 0 && message.member?.roles.cache.some(r => comeRoles.includes(r.id));
    const hasAccess = hasCommandAccess(message.member, "come") || hasComeRole;
    if (!hasAccess && !isOwner) {
      return;
    }
    let targetUser = message.mentions.users.first();
    if (!targetUser && args.length > 0) {
      if (/^\d+$/.test(args[0])) {
        try {
          targetUser = await client.users.fetch(args[0]);
        } catch (error) {
        }
      }
    }
    if (!targetUser) {
      return;
    }
    if (targetUser.id === message.author.id) {
      return message.reply(`${emojis.error} ${t("admin.come_self", lang)}`);
    }
    if (targetUser.id === client.user.id) {
      return message.reply(`${emojis.error} ${t("admin.come_bot", lang)}`);
    }
    let inviteLink = configProvider.get("SERVER_INVITE_LINK");
    if (!inviteLink) {
      try {
        const channel =
          message.guild.channels.cache.find(
            (ch) =>
              ch.type === 0 &&
              ch
                .permissionsFor(message.guild.members.me)
                ?.has(["CreateInstantInvite", "ViewChannel"])
          ) || message.channel;
        if (channel) {
          const invite = await channel.createInvite({
            maxAge: 0,
            maxUses: 0,
            unique: false,
          });
          inviteLink = `https://discord.gg/${invite.code}`;
        } else {
          inviteLink = "https://discord.gg/";
        }
      } catch (error) {
        console.error("Error creating invite:", error);
        inviteLink = "https://discord.gg/";
      }
    }
    const channelMention = `<#${message.channelId}>`;
    const dmContent = `${targetUser}\n${t("admin.come_dm", lang, { channelEmoji: emojis.channel, channel: channelMention, sentByEmoji: emojis.sentBy, sender: message.author.tag })}`;
    const container = new ContainerBuilder().addTextDisplayComponents(
      new TextDisplayBuilder().setContent(dmContent)
    );
    try {
      await targetUser.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      await targetUser.send(inviteLink);
      await message.reply(`${emojis.success} ${t("admin.come_sent", lang)}`);
    } catch (error) {
      const userLine = t("admin.come_dm_user", lang, { user: targetUser.tag });
      const titleLine = t("admin.come_dm_failed_title", lang);
      if (error.code === 50007) {
        await message.reply(
          `${emojis.error} ${titleLine}\n\n> ${emojis.channel} ${userLine}\n\n> ${emojis.sentBy} ${t("admin.come_dm_reason_closed", lang)}`
        );
      } else if (error.code === 50001) {
        await message.reply(
          `${emojis.error} ${titleLine}\n\n> ${emojis.channel} ${userLine}\n\n> ${emojis.sentBy} ${t("admin.come_dm_reason_unreachable", lang)}`
        );
      } else {
        await message.reply(
          `${emojis.error} ${titleLine}\n\n> ${emojis.channel} ${userLine}\n\n> ${emojis.sentBy} ${t("admin.come_dm_reason_error", lang)}`
        );
      }
    }
  } catch (error) {
    console.error("Error in come command:", error);
    try {
      await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
    } catch (replyError) {
      console.error("Error sending error message:", replyError);
    }
  }
}
module.exports = {
  name: "come",
  description: "استدعاء عضو إلى الروم الحالي (للإدارة فقط)",
  executeStr: "come", 
  execute,
};
