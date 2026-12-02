const Prison = require('../../../models/moderation/Prison');
const emojis = require("../../../data/emojis");
const ms = require("ms");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { PRISON_ROLE_ID } = require("../../../config/rolePermissions");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  name: "prison",
  description: "Give a user the prison role for a specified duration",
  args: true,
  usage: "<user> [duration]",
  execute: async (client, message, args) => {
    if (!message.guild) return;
    if (!hasCommandAccess(message.member, "prison")) {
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
    if (targetUser.id === message.author.id) {
      return message.reply(
        `${emojis.error} ${t("moderation.prison_self", lang)}`
      );
    }
    if (targetUser.bot) {
      return message.reply(
        `${emojis.error} ${t("moderation.prison_bot", lang)}`
      );
    }
    if (
      getEffectiveHighestPosition(targetMember) >=
      getEffectiveHighestPosition(message.member) &&
      message.author.id !== message.guild.ownerId
    ) {
      return message.reply(
        `${emojis.error} ${t("moderation.prison_higher_role", lang)}`
      );
    }
    let duration = "5m";
    if (args[1]) {
      duration = args[1];
    }
    let durationMs;
    try {
      durationMs = ms(duration);
      if (!durationMs || durationMs < 1000) {
        return message.reply(
          `${emojis.error} ${t("moderation.prison_invalid_dur", lang)}`
        );
      }
    } catch (error) {
      return message.reply(
        `${emojis.error} ${t("moderation.prison_invalid_dur", lang)}`
      );
    }
    try {
      const existingPrison = await Prison.findOne({
        guildId: message.guild.id,
        userId: targetUser.id,
      });
      if (existingPrison) {
        return message.reply(
          `${emojis.error} ${t("moderation.prison_already", lang)}`
        );
      }
      const rolesToSave = targetMember.roles.cache
        .filter(r => r.id !== message.guild.id && !PRISON_ROLE_ID.includes(r.id))
        .map(r => r.id);
      await targetMember.roles.set([]).catch(err => {
        console.error("[PRISON] Error removing roles:", err);
      });
      if (PRISON_ROLE_ID.length > 0) {
        await targetMember.roles.add(PRISON_ROLE_ID).catch(err => {
          console.error("[PRISON] Error adding prison role:", err);
        });
      }
      const expiresAt = new Date(Date.now() + durationMs);
      const newPrison = new Prison({
        guildId: message.guild.id,
        userId: targetUser.id,
        moderatorId: message.author.id,
        expiresAt,
        roles: rolesToSave,
        reason: args.slice(2).join(" ") || "No reason provided",
      });
      await newPrison.save();
      const durationText = ms(durationMs, { long: true });
      await message.reply(
        `${emojis.success} ${t("moderation.prison_success", lang, { userId: targetUser.id, duration: durationText })}`
      );
      try {
        const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js");
        const dmEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle(`${emojis.warn} ${t("moderation.prison_dm_title", lang)}`)
          .setDescription(t("moderation.prison_dm_desc", lang, { guild: message.guild.name }))
          .addFields(
            { name: `${emojis.time} ${t("moderation.prison_dm_dur", lang)}`, value: `\`${durationText}\``, inline: true },
            { name: `${emojis.user} ${t("moderation.prison_dm_by", lang)}`, value: `${message.author.tag}`, inline: true },
            { name: `${emojis.pin} ${t("moderation.prison_dm_reason", lang)}`, value: newPrison.reason || t("moderation.prison_dm_no_reason", lang), inline: false }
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
      console.error("Error in prison command:", error);
      await message.reply(
        `${emojis.error} ${t("admin.cmd_error", lang)}`
      );
    }
  },
};
