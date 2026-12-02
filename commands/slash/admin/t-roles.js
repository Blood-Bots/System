const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasBypass, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("t-roles")
    .setDescription("نقل الرتب من عضو إلى عضو آخر / Transfer roles from one user to another")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false)
    .addUserOption(option =>
      option
        .setName("source")
        .setDescription("العضو المصدر (الذي يملك الرتب حالياً) / Source member")
        .setRequired(true)
    )
    .addUserOption(option =>
      option
        .setName("target")
        .setDescription("العضو الهدف (الذي سيستقبل الرتب) / Target member")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      if (!hasBypass(interaction.member) && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({
          content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
          ephemeral: true
        });
      }
      const sourceUser = interaction.options.getUser("source");
      const targetUser = interaction.options.getUser("target");
      const sourceMember = await interaction.guild.members.fetch(sourceUser.id).catch(() => null);
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (!sourceMember || !targetMember) {
        return interaction.reply({
          content: `${emojis.error} ${t("moderation.prison_not_in_guild", lang)}`,
          ephemeral: true
        });
      }
      if (sourceMember.id === targetMember.id) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.troles_same", lang)}`,
          ephemeral: true
        });
      }
      if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.troles_no_perm", lang)}`,
          ephemeral: true
        });
      }
      const isOwner = interaction.user.id === interaction.guild.ownerId;
      const execEffPos = getEffectiveHighestPosition(interaction.member);
      const botHighestPos = interaction.guild.members.me.roles.highest.position;
      const rolesToTransfer = sourceMember.roles.cache.filter(role => {
        const isEveryone = role.id === interaction.guild.id;
        const isManaged = role.managed;
        const isHigherThanBot = role.position >= botHighestPos;
        const isHigherThanExec = !isOwner && role.position >= execEffPos;
        return !isEveryone && !isManaged && !isHigherThanBot && !isHigherThanExec;
      });
      if (rolesToTransfer.size === 0) {
        return interaction.reply({
          content: `${emojis.error} ${t("admin.troles_none", lang, { source: sourceMember })}`,
          ephemeral: true
        });
      }
      await interaction.deferReply();
      const statusMsg = await interaction.editReply(`${emojis.loading} ${t("admin.troles_progress", lang, { count: rolesToTransfer.size, username: sourceMember.user.username })}`);
      try {
        const roleIds = Array.from(rolesToTransfer.keys());
        await targetMember.roles.add(roleIds, `Transfer from ${sourceMember.user.tag} by ${interaction.user.tag}`);
        await sourceMember.roles.remove(roleIds, `Transfer to ${targetMember.user.tag} by ${interaction.user.tag}`);
        await interaction.editReply({
          content: `${emojis.success} ${t("admin.troles_done", lang, { dot: emojis.dot, source: sourceMember, target: targetMember, count: rolesToTransfer.size, roles: rolesToTransfer.map(r => `\`${r.name}\``).join(", ") })}`
        });
      } catch (err) {
        console.error("[Slash T-Roles Error]", err);
        await interaction.editReply(`${emojis.error} ${t("admin.troles_failed", lang, { error: err.message })}`);
      }
    } catch (error) {
      console.error("[Slash T-Roles Global Error]", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("admin.troles_unexpected", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("admin.troles_unexpected", lang)}`, ephemeral: true });
      }
    }
  },
};
