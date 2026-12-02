const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const {
  MessageFlags,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');

async function handleApplyButtons(interaction) {
  const { customId, guild, user, channel } = interaction;
  if (!customId.startsWith("apply:")) return false;

  const {
    getApplyTicketData,
    saveApplyTicket,
    claimApplyTicket,
    unclaimApplyTicket,
  } = require('../../../systems/tickets/applySystem');

  const ticketData = await getApplyTicketData(channel.id);
  if (!ticketData) return false;

  const APPLY_ROLES = configProvider.getArray("APPLY_ROLES");

  const mgmtRoles = configProvider.getArray("APPLY_MANAGEMENT_ROLE_ID");
  for (const role of mgmtRoles) {
    if (role && !APPLY_ROLES.includes(role)) {
      APPLY_ROLES.push(role);
    }
  }

  const isStaff = interaction.member.roles.cache.some((role) =>
    APPLY_ROLES.includes(role.id)
  );

  if (
    !isStaff &&
    !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
  ) {
    await interaction.reply({
      content: t('handlers.tkt_btn_staff_only', getBotLang(_cpI18n), { emoji: emojis.error }),
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  if (customId === "apply:claim") {
    try {
      await interaction.deferUpdate();
    } catch (deferError) {
      console.error("[ApplyHandler] Failed to defer update for claim:", deferError);
      return true;
    }

    try {
      const claimedTicket = await claimApplyTicket(channel.id, user.id);
      if (!claimedTicket) {
        const currentTicketData = await getApplyTicketData(channel.id);
        await interaction.followUp({
          content: t('handlers.tkt_already_claimed', getBotLang(_cpI18n), { emoji: emojis.error, userId: currentTicketData?.claimedBy || '' }),
          flags: MessageFlags.Ephemeral,
        });
        return true;
      }
      Object.assign(ticketData, claimedTicket);

      const applicantId = ticketData.userId;
      const overwrites = channel.permissionOverwrites.cache;
      for (const [id, overwrite] of overwrites) {
        if (overwrite.type === 1 && id !== applicantId && id !== user.id) {
          await channel.permissionOverwrites.delete(id).catch(() => null);
        }
      }

      for (const roleId of APPLY_ROLES) {
        if (!roleId) continue;

        if (mgmtRoles.includes(roleId)) continue;

        const cleanRoleId = String(roleId).trim();
        if (!/^\d{17,20}$/.test(cleanRoleId) || !channel.guild.roles.cache.has(cleanRoleId)) continue;

        await channel.permissionOverwrites.edit(cleanRoleId, {
          SendMessages: false,
        }).catch(() => null);
      }

      await channel.permissionOverwrites.edit(user.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      });

      if (applicantId && applicantId !== user.id) {
        await channel.permissionOverwrites.edit(applicantId, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        });
      }

      await refreshApplyControlPanel(interaction, ticketData);

      const { addPoints } = require('../../../systems/core/statsSystem');
      await addPoints(user.id, guild.id, 1);

      await interaction.followUp({
        content: t('handlers.tkt_claimed_ok', getBotLang(_cpI18n), { emoji: emojis.success, user }),
        ephemeral: false,
      });
    } catch (error) {
      console.error("[ApplyHandler] Claim Error:", error);
      await interaction.followUp({
        content: t('handlers.tkt_claim_err', getBotLang(_cpI18n), { emoji: emojis.error }),
        flags: MessageFlags.Ephemeral,
      });
    }
    return true;
  }

  if (customId === "apply:unclaim") {
    if (ticketData.claimedBy !== user.id) {
      await interaction.reply({
        content: t('handlers.tkt_not_claimer', getBotLang(_cpI18n), { emoji: emojis.error }),
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    try {
      await interaction.deferUpdate();
    } catch (deferError) {
      console.error("[ApplyHandler] Failed to defer update for unclaim:", deferError);
      return true;
    }

    try {
      const updatedTicketData = await unclaimApplyTicket(channel.id, user.id);
      if (!updatedTicketData) {
        await interaction.followUp({
          content: t('handlers.tkt_not_claimer', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        });
        return true;
      }
      const oldClaimerId = user.id;
      Object.assign(ticketData, updatedTicketData);

      for (const roleId of APPLY_ROLES) {
        if (!roleId) continue;
        
        const cleanRoleId = String(roleId).trim();
        if (!/^\d{17,20}$/.test(cleanRoleId) || !channel.guild.roles.cache.has(cleanRoleId)) continue;

        await channel.permissionOverwrites.edit(cleanRoleId, {
          SendMessages: true,
        }).catch(() => null);
      }

      if (oldClaimerId) {
        await channel.permissionOverwrites
          .delete(oldClaimerId)
          .catch(() => null);
      }

      await refreshApplyControlPanel(interaction, ticketData);

      await interaction.followUp({
        content: t('handlers.tkt_unclaimed_ok', getBotLang(_cpI18n), { emoji: emojis.ticketUnclaim, user }),
        ephemeral: false,
      });
    } catch (error) {
      console.error("[ApplyHandler] Unclaim Error:", error);
      await interaction.followUp({
        content: t('handlers.tkt_unclaim_err', getBotLang(_cpI18n), { emoji: emojis.error }),
        flags: MessageFlags.Ephemeral,
      });
    }
    return true;
  }

  return false;
}

async function refreshApplyControlPanel(interaction, ticketData) {
  const claimButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(ticketData.claimedBy ? "apply:unclaim" : "apply:claim")
      .setLabel(ticketData.claimedBy ? t('handlers.tkt_btn_unclaim', getBotLang(_cpI18n)) : t('handlers.tkt_btn_claim', getBotLang(_cpI18n)))
      .setEmoji(ticketData.claimedBy ? emojis.ticketUnclaim : emojis.ticket)
      .setStyle(
        ticketData.claimedBy ? ButtonStyle.Secondary : ButtonStyle.Success
      )
  );

  const container = new ContainerBuilder().addActionRowComponents(claimButton);

  await interaction.editReply({
    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
    components: [container],
  });
}

module.exports = { handleApplyButtons };
