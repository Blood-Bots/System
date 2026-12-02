const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits } = require("discord.js");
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
    if (!hasCommandAccess(message.member, "roleicon")) {
      return;
    }
    if (message.guild.premiumTier < 2) {
      if (!message.guild.features.includes("ROLE_ICONS")) {
        return message.reply(
          `${emojis.error} ${t("admin.roleicon_tier_req", lang)}`
        );
      }
    }
    const roleQuery = args[0];
    if (!roleQuery) {
      return message.reply(
        `${emojis.error} ${t("admin.roleicon_specify_role", lang, { prefix })}`
      );
    }
    let role = message.mentions.roles.first();
    if (!role) {
      const roleId = roleQuery.replace(/[<@&>]/g, "");
      role = await message.guild.roles.fetch(roleId).catch(() => null);
    }
    if (!role) {
      return message.reply(`${emojis.error} ${t("admin.inrole_not_found", lang)}`);
    }
    if (
      getEffectiveHighestPosition(message.member) <= role.position &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("admin.roleicon_higher_role", lang)}`
      );
    }
    if (!role.editable) {
      return message.reply(
        `${emojis.error} ${t("admin.roleicon_bot_higher", lang)}`
      );
    }
    let iconUrl = null;
    if (message.attachments.size > 0) {
      iconUrl = message.attachments.first().url;
    } else if (args[1]) {
      const emojiMatch = args[1].match(/<a?:(\w+):(\d+)>/);
      if (emojiMatch) {
        const isAnimated = args[1].includes("<a:");
        iconUrl = `https://cdn.discordapp.com/emojis/${emojiMatch[2]}.${
          isAnimated ? "gif" : "png"
        }`;
      } else {
        iconUrl = args[1];
      }
    }
    if (
      args[1] &&
      ["remove", "delete", "reset", "حذف"].includes(args[1].toLowerCase())
    ) {
      iconUrl = null;
    } else if (!iconUrl) {
      return message.reply(
        `${emojis.error} ${t("admin.roleicon_missing_img", lang)}`
      );
    }
    if (iconUrl && !iconUrl.startsWith("http://") && !iconUrl.startsWith("https://")) {
      return message.reply(
        `${emojis.error} ${t("admin.roleicon_invalid_url", lang)}`
      );
    }
    let iconSource = iconUrl;
    if (iconUrl) {
      const isGif = iconUrl.toLowerCase().includes(".gif") || 
                    (message.attachments.size > 0 && message.attachments.first().contentType?.includes("gif"));
      if (isGif) {
        try {
          const fetch = require("node-fetch");
          const { createCanvas, loadImage } = require("canvas");
          const response = await fetch(iconUrl);
          const buffer = await response.buffer();
          const img = await loadImage(buffer);
          const canvas = createCanvas(img.width, img.height);
          const ctx = canvas.getContext("2d");
          ctx.clearRect(0, 0, img.width, img.height);
          ctx.drawImage(img, 0, 0);
          iconSource = canvas.toBuffer("image/png");
        } catch (convError) {
          console.error("[ROLEICON PREFIX] Error converting animated GIF to transparent PNG:", convError);
          iconSource = iconUrl;
        }
      }
    }
    await role.setIcon(iconSource);
    if (iconUrl) {
      await message.reply(
        `${emojis.success} ${t("admin.roleicon_updated", lang, { role: role.name })}`
      );
    } else {
      await message.reply(
        `${emojis.success} ${t("admin.roleicon_removed", lang, { role: role.name })}`
      );
    }
  } catch (error) {
    console.error("Error in roleicon command:", error);
    if (error.code === 50013) {
      return message.reply(
        `${emojis.error} ${t("admin.roleicon_perm_err", lang)}`
      );
    }
    await message.reply(`${emojis.error} ${t("admin.roleicon_change_err", lang)}`);
  }
}
module.exports = {
  name: "roleicon",
  description: "تغيير أيقونة الرتبة (تتطلب لفل 2)",
  execute,
};
