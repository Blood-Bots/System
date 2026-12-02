const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const Prison = require('../../../models/moderation/Prison');
const emojis = require("../../../data/emojis");
const ms = require("ms");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { PRISON_ROLE_ID } = require("../../../config/rolePermissions");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("prison")
    .setDescription("Give a user the prison role for a specified duration")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("User to put in prison")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("duration")
        .setDescription("Duration (e.g., 5m, 1h, 30s) - Default: 5m")
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName("reason")
        .setDescription("Reason for prison")
        .setRequired(false)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    if (!hasCommandAccess(interaction.member, "prison")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        flags: MessageFlags.Ephemeral,
      });
    }
    await interaction.deferReply();
    const targetUser = interaction.options.getUser("user");
    const duration = interaction.options.getString("duration") || "5m";
    const reason = interaction.options.getString("reason") || t("moderation.warn_no_reason", lang);
    const targetMember = await interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (!targetMember) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.prison_not_in_guild", lang)}`
      );
    }
    if (targetUser.id === interaction.user.id) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.prison_self", lang)}`
      );
    }
    if (targetUser.bot) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.prison_bot", lang)}`
      );
    }
    if (
      getEffectiveHighestPosition(targetMember) >=
      getEffectiveHighestPosition(interaction.member) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.prison_higher_role", lang)}`
      );
    }
    let durationMs;
    try {
      durationMs = ms(duration);
      if (!durationMs || durationMs < 1000) {
        return interaction.editReply(
          `${emojis.error} ${t("moderation.prison_invalid_dur", lang)}`
        );
      }
    } catch (error) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.prison_invalid_dur", lang)}`
      );
    }
    try {
      const existingPrison = await Prison.findOne({
        guildId: interaction.guild.id,
        userId: targetUser.id,
      });
      if (existingPrison) {
        return interaction.editReply(
          `${emojis.error} ${t("moderation.prison_already", lang)}`
        );
      }
      const rolesToSave = targetMember.roles.cache
        .filter(r => r.id !== interaction.guild.id && !PRISON_ROLE_ID.includes(r.id))
        .map(r => r.id);

      const botMember = await interaction.guild.members.fetch(interaction.client.user.id);
      const newRoles = targetMember.roles.cache.filter(r => {
        if (r.id === interaction.guild.id) return true;
        if (r.managed) return true;
        if (r.position >= botMember.roles.highest.position) return true;
        if (PRISON_ROLE_ID.includes(r.id)) return true;
        return false;
      });

      const finalRoles = [...newRoles.keys()];
      for (const pid of PRISON_ROLE_ID) {
        if (!finalRoles.includes(pid)) {
          finalRoles.push(pid);
        }
      }

      await targetMember.roles.set(finalRoles).catch(err => {
        console.error("[PRISON] Error setting roles in prison command:", err);
      });
      const expiresAt = new Date(Date.now() + durationMs);
      const newPrison = new Prison({
        guildId: interaction.guild.id,
        userId: targetUser.id,
        moderatorId: interaction.user.id,
        expiresAt,
        roles: rolesToSave,
        reason,
      });
      await newPrison.save();
      const durationText = ms(durationMs, { long: true });
      await interaction.editReply(
        `${emojis.success} ${t("moderation.prison_success", lang, { userId: targetUser.id, duration: durationText })}`
      );
      try {
        const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js");
        const dmEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle(`${emojis.warn} ${t("moderation.prison_dm_title", lang)}`)
          .setDescription(t("moderation.prison_dm_desc", lang, { guild: interaction.guild.name }))
          .addFields(
            { name: `${emojis.time} ${t("moderation.prison_dm_dur", lang)}`, value: `\`${durationText}\``, inline: true },
            { name: `${emojis.user} ${t("moderation.prison_dm_by", lang)}`, value: `${interaction.user.tag}`, inline: true },
            { name: `${emojis.pin} ${t("moderation.prison_dm_reason", lang)}`, value: newPrison.reason || t("moderation.prison_dm_no_reason", lang), inline: false }
          )
          .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
          .setTimestamp()
          .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL({ dynamic: true }) });
        const serverButton = new ButtonBuilder()
          .setLabel(t("moderation.prison_dm_btn", lang, { guild: interaction.guild.name }))
          .setStyle(ButtonStyle.Link)
          .setURL(`https://discord.com/channels/${interaction.guild.id}`);
        const row = new ActionRowBuilder().addComponents(serverButton);
        await targetUser.send({ embeds: [dmEmbed], components: [row] });
      } catch (err) {
      }
    } catch (error) {
      console.error("Error in prison command:", error);
      await interaction.editReply(
        `${emojis.error} حدث خطأ أثناء تنفيذ الأمر.`
      );
    }
  },
};
