const Prison = require('../../../models/moderation/Prison');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { PRISON_ROLE_ID } = require("../../../config/rolePermissions");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "unprison",
  description: "Remove the prison role from a user",
  args: true,
  usage: "<user>",
  execute: async (client, message, args) => {
    if (!message.guild) return;
    if (!hasCommandAccess(message.member, "unprison")) {
      return;
    }
    const lang = getBotLang(configProvider);
    const targetUser =
      message.mentions.users.first() || (args[0] && await client.users.fetch(args[0]).catch(() => null));
    if (!targetUser) {
      return message.reply(
        `${emojis.error} ${t("moderation.prison_specify_user", lang)}`
      );
    }
    const targetMember = await message.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (!targetMember) {
      return message.reply(
        `${emojis.error} ${t("moderation.prison_not_in_guild", lang)}`
      );
    }
    if (
      getEffectiveHighestPosition(targetMember) >=
      getEffectiveHighestPosition(message.member) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("moderation.unprison_higher_role", lang)}`
      );
    }
    try {
      const existingPrison = await Prison.findOne({
        guildId: message.guild.id,
        userId: targetUser.id,
      });
      if (!existingPrison) {
        return message.reply(
          `${emojis.error} ${t("moderation.unprison_not_in_prison", lang)}`
        );
      }
      if (existingPrison.roles && existingPrison.roles.length > 0) {
        await targetMember.roles.add(existingPrison.roles).catch(err => {
          console.error("[UNPRISON] Error restoring roles:", err);
        });
      }
      const rolesToRemove = PRISON_ROLE_ID.filter(id => targetMember.roles.cache.has(id));
      if (rolesToRemove.length > 0) {
        await targetMember.roles.remove(rolesToRemove).catch(err => {
          console.error("[UNPRISON] Error removing prison role:", err);
        });
      }
      await Prison.deleteOne({ _id: existingPrison._id });
      await message.reply(
        `${emojis.success} ${t("moderation.unprison_success", lang, { userId: targetUser.id })}`
      );
      try {
        const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js");
        const dmEmbed = new EmbedBuilder()
          .setColor("#00FF00")
          .setTitle(`${emojis.success} ${t("moderation.unprison_dm_title", lang)}`)
          .setDescription(t("moderation.unprison_dm_desc", lang, { guild: message.guild.name }))
          .addFields(
            { name: `${emojis.user} ${t("moderation.prison_dm_by", lang)}`, value: `${message.author.tag}`, inline: true }
          )
          .setThumbnail(message.guild.iconURL({ dynamic: true }))
          .setTimestamp()
          .setFooter({ text: message.guild.name, iconURL: message.guild.iconURL({ dynamic: true }) });
        const serverButton = new ButtonBuilder()
          .setLabel(t("moderation.prison_dm_btn", lang, { guild: message.guild.name }))
          .setStyle(ButtonStyle.Link)
          .setURL(`https://discord.com/channels/${message.guild.id}`);
        const row = new ActionRowBuilder().addComponents(serverButton);
        await targetUser.send({ embeds: [dmEmbed], components: [row] });
      } catch (err) {
      }
    } catch (error) {
      console.error("Error in unprison command:", error);
      await message.reply(
        `${emojis.error} ${t("admin.cmd_error", lang)}`
      );
    }
  },
};
