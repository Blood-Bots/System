const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const emojis = require("../../../data/emojis");
const InviteJoin = require("../../../models/guild/InviteJoin");
const InviteStats = require("../../../models/guild/InviteStats");
const { primeGuildInvites } = require("../../../utils/inviteTracker");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.reset_points_admin", lang)}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const guildId = interaction.guild.id;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    await interaction.editReply(`${emojis.loading} ${t("admin.resetinvites_step1", lang)}`);
    const joinResult = await InviteJoin.deleteMany({ guildId }).catch(e => {
        console.error("Error deleting InviteJoin:", e);
        return { deletedCount: 0 };
    });

    await interaction.editReply(`${emojis.loading} ${t("admin.resetinvites_step2", lang)}`);
    const statsResult = await InviteStats.deleteMany({ guildId }).catch(e => {
        console.error("Error deleting InviteStats:", e);
        return { deletedCount: 0 };
    });

    await interaction.editReply(`${emojis.loading} ${t("admin.resetinvites_step3", lang)}`);

    const client = interaction.client;
    if (client.joinInviteData) client.joinInviteData.clear();
    if (client.inviteCache) client.inviteCache.delete(guildId);
    if (client.vanityUsesCache) client.vanityUsesCache.delete(guildId);

    await primeGuildInvites(client, interaction.guild).catch(() => {});

    const totalDeleted = (joinResult.deletedCount || 0) + (statsResult.deletedCount || 0);
    return interaction.editReply(`${emojis.success} ${t("admin.resetinvites_done", lang, { count: totalDeleted })}`);
  } catch (error) {
    console.error("Error in resetinvites slash command:", error);
    if (interaction.replied || interaction.deferred) {
      return interaction.editReply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
    }
    return interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

const data = new SlashCommandBuilder()
  .setName("resetinvites")
  .setDescription("Reset لكل نظام الانفايتات (Admin Only)")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

module.exports = { slashExecute, data };
