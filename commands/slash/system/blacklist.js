const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { addToBlacklist, isBlacklisted } = require('../../../systems/moderation/blacklistSystem');
const emojis = require("../../../data/emojis");
const { getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("blacklist")
    .setDescription("Blacklist a user")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("The user to blacklist")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("duration")
        .setDescription("Duration (e.g. 24h, 1m). Leave empty for permanent.")
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName("reason")
        .setDescription("Reason for blacklisting")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    const lang = getBotLang(configProvider);
    const targetUser = interaction.options.getUser("user");
    const duration = interaction.options.getString("duration");
    const reason =
      interaction.options.getString("reason") || "No reason provided";
    if (duration && !/^(\d+)([smhd])$/.test(duration)) {
      return interaction.reply({
        content: t("system.bl_invalid_dur", lang),
        ephemeral: true,
      });
    }
    const owners = configProvider.getArray("OWNER_ID") || [];
    if (owners.includes(targetUser.id)) {
      if (!owners.includes(interaction.user.id)) {
        addToBlacklist(interaction.user.id, interaction.client.user?.id || "SYSTEM", t("system.bl_owner_reason", lang), null);
      }
      return interaction.reply({
        content: t("system.bl_owner_reply", lang),
      });
    }
    const blacklisted = await isBlacklisted(targetUser.id);
    if (blacklisted) {
      return interaction.reply({
        content: `${emojis.error} ${t("system.blacklist_already", lang)}`,
        ephemeral: true,
      });
    }
    const targetMember = await interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (targetMember) {
      const authorMember = interaction.member;
      if (
        getEffectiveHighestPosition(targetMember) >=
        getEffectiveHighestPosition(authorMember) &&
        interaction.user.id !== interaction.guild.ownerId
      ) {
        return interaction.reply({
          content: `${emojis.error} ${t("system.bl_higher_role", lang)}`,
          ephemeral: true,
        });
      }
    }
    addToBlacklist(targetUser.id, interaction.user.id, reason, duration);
    try {
      const member = await interaction.guild.members
        .fetch(targetUser.id)
        .catch(() => null);
      if (member && member.voice.channel) {
        await member.voice.disconnect().catch(() => { });
      }
    } catch (e) { }
    await interaction.reply({
      content: `${emojis.success} ${t("system.bl_added", lang, { user: targetUser.tag, duration: duration || t("system.bl_permanent", lang), reason })}`,
    });
  },
};
