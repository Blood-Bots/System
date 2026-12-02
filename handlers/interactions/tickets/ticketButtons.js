const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  TextDisplayBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { closeTicket, renameTicket, getTicketData, canManageTicket, claimTicket, unclaimTicket } = require('../../../systems/tickets/ticketSystem');

const { refreshTicketControlPanel } = require('./controlPanel');
const { saveTicket } = require('../../../systems/tickets/ticketSystem');
const { addPoints } = require('../../../systems/core/statsSystem');
const activeClaims = new Set();

async function handleTicketButtons(interaction) {
  const { customId, channel, user } = interaction;

  const blacklistRole = configProvider.get("TICKET_BLACKLIST_ROLE_ID");
  if (blacklistRole && interaction.member.roles.cache.has(blacklistRole)) {
    return await interaction.reply({
      content: t('handlers.tkt_blacklisted', getBotLang(_cpI18n), { emoji: emojis.warning }),
      flags: MessageFlags.Ephemeral,
    });
  }

  if (customId === "ticket:close") {
    await closeTicket(interaction);
    return true;
  }

  if (
    customId === "ticket:claim_interaction" ||
    customId === "ticket:unclaim_interaction"
  ) {
    if (!interaction.deferred && !interaction.replied) {
      try {
        await interaction.deferUpdate();
      } catch (deferError) {
        console.error("[TicketHandler] Failed to defer update in handleTicketButtons:", deferError);
        return true;
      }
    }

    
    

    const ticketData = await getTicketData(channel);
    if (!ticketData) return false;

    let allowedRoles = [];
    let mgmtRoles = [];
    if (ticketData.ticketType === "Ads") {
      const adsRole = configProvider.get("ADS_SUPPORT_ROLE_ID");
      if (adsRole) {
        const roleId = Array.isArray(adsRole) ? adsRole[0] : adsRole;
        if (roleId) allowedRoles.push(roleId.trim());
      }
      mgmtRoles = configProvider.getArray("ADS_MANAGEMENT_ROLE_ID");
    } else if (ticketData.ticketType === "Responsibilities") {
      const respRole = configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID");
      if (respRole) {
        const roleId = Array.isArray(respRole) ? respRole[0] : respRole;
        if (roleId) allowedRoles.push(roleId.trim());
      }
      mgmtRoles = configProvider.getArray("RESPONSIBILITIES_MANAGEMENT_ROLE_ID");
    } else if (ticketData.ticketType === "Staff") {
      allowedRoles = configProvider.getArray("STAFF_ROLES");
      mgmtRoles = configProvider.getArray("STAFF_MANAGEMENT_ROLE_ID");
    } else if (ticketData.applyType) {
      allowedRoles = configProvider.getArray("APPLY_ROLES");
      mgmtRoles = configProvider.getArray("APPLY_MANAGEMENT_ROLE_ID");
    } else {
      allowedRoles = configProvider.getArray("SUPPORT_ROLES");
      mgmtRoles = configProvider.getArray("TICKET_MANAGEMENT_ROLE_ID");
    }

    for (const roleId of mgmtRoles) {
      if (roleId && !allowedRoles.includes(roleId)) {
        allowedRoles.push(roleId);
      }
    }

    const isStaff = interaction.member.roles.cache.some((role) =>
      allowedRoles.includes(role.id)
    );

    if (
      !isStaff &&
      !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      await interaction.followUp({
        content: t('handlers.tkt_btn_staff_only', getBotLang(_cpI18n), { emoji: emojis.error }),
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    if (customId === "ticket:claim_interaction") {
      if (activeClaims.has(channel.id)) {
        await interaction.followUp({
          content: t('handlers.tkt_claim_busy', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        });
        return true;
      }
      activeClaims.add(channel.id);

      try {
        const freshTicketData = await claimTicket(channel.id, user.id);
        if (!freshTicketData) {
          const currentTicketData = await getTicketData(channel);
          await interaction.followUp({
            content: t('handlers.tkt_already_claimed', getBotLang(_cpI18n), { emoji: emojis.error, userId: currentTicketData?.claimedBy || '' }),
            flags: MessageFlags.Ephemeral,
          });
          activeClaims.delete(channel.id);
          return true;
        }

        const applicantId = freshTicketData.userId;
        const overwrites = channel.permissionOverwrites.cache;
        for (const [id, overwrite] of overwrites) {
          if (overwrite.type === 1 && id !== applicantId && id !== user.id) {
            await channel.permissionOverwrites.delete(id).catch(() => null);
          }
        }

        for (const roleId of allowedRoles) {
          if (!roleId) continue;

          const cleanRoleId = String(roleId).trim();
          if (!/^\d{17,20}$/.test(cleanRoleId)) {
            continue;
          }

          if (mgmtRoles.includes(cleanRoleId)) continue;

          const roleExists = channel.guild.roles.cache.has(cleanRoleId);
          if (!roleExists) {
            continue;
          }

          await channel.permissionOverwrites.edit(cleanRoleId, {
            SendMessages: false,
          }).catch(err => {
            console.error(`[TicketHandler] Failed to edit perms for role ${cleanRoleId}:`, err.message);
          });
        }
        await channel.permissionOverwrites.edit(user.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        });

        if (applicantId && applicantId !== user.id) {
          if (/^\d{17,20}$/.test(applicantId)) {
            try {
              await channel.permissionOverwrites.create(applicantId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true,
              });
            } catch (err) {
              console.warn(
                `[TicketHandler] Failed to update perms for owner ${applicantId}:`,
                err.message
              );
            }
          }
        }

        await refreshTicketControlPanel(interaction, freshTicketData);

        
        await addPoints(user.id, interaction.guild.id, 1);

        await interaction.followUp({
          content: t('handlers.tkt_claimed_ok', getBotLang(_cpI18n), { emoji: emojis.success, user }),
          ephemeral: false,
        });
      } catch (error) {
        console.error("[TicketHandler] Claim Error:", error);
      } finally {
        activeClaims.delete(channel.id);
      }
      return true;
    }

    if (customId === "ticket:unclaim_interaction") {
      if (activeClaims.has(channel.id)) {
        await interaction.followUp({
          content: t('handlers.tkt_unclaim_busy', getBotLang(_cpI18n), { emoji: emojis.error }),
          flags: MessageFlags.Ephemeral,
        });
        return true;
      }
      activeClaims.add(channel.id);

      try {
        const freshTicketData = await getTicketData(channel);
        if (!freshTicketData) {
          activeClaims.delete(channel.id);
          return false;
        }

        if (freshTicketData.claimedBy !== user.id) {
          await interaction.followUp({
            content: t('handlers.tkt_not_claimer', getBotLang(_cpI18n), { emoji: emojis.error }),
            flags: MessageFlags.Ephemeral,
          });
          activeClaims.delete(channel.id);
          return true;
        }

        const updatedTicketData = await unclaimTicket(channel.id, user.id);
        if (!updatedTicketData) {
          await interaction.followUp({
            content: t('handlers.tkt_not_claimer', getBotLang(_cpI18n), { emoji: emojis.error }),
            flags: MessageFlags.Ephemeral,
          });
          activeClaims.delete(channel.id);
          return true;
        }
        const oldClaimerId = user.id;
        freshTicketData.claimedBy = null;

        for (const roleId of allowedRoles) {
          if (!roleId) continue;

          const cleanRoleId = String(roleId).trim();
          if (!/^\d{17,20}$/.test(cleanRoleId)) continue;

          const roleExists = channel.guild.roles.cache.has(cleanRoleId);
          if (!roleExists) continue;

          await channel.permissionOverwrites.edit(cleanRoleId, {
            SendMessages: true,
          }).catch(err => {
            console.error(`[TicketHandler] Failed to edit perms for role ${cleanRoleId}:`, err.message);
          });
        }

        if (oldClaimerId) {
          await channel.permissionOverwrites
            .delete(oldClaimerId)
            .catch(() => null);
        }

        await refreshTicketControlPanel(interaction, freshTicketData);

        
        await addPoints(user.id, interaction.guild.id, -1);

        await interaction.followUp({
          content: t('handlers.tkt_unclaimed_ok', getBotLang(_cpI18n), { emoji: emojis.ticketUnclaim, user }),
          ephemeral: false,
        });
      } catch (error) {
        console.error("[TicketHandler] Unclaim Error:", error);
      } finally {
        activeClaims.delete(channel.id);
      }
      return true;
    }
  }

  if (customId === "ticket:rename") {
    const modal = new ModalBuilder()
      .setCustomId("ticket:rename_modal")
      .setTitle(t('handlers.tkt_rename_title', getBotLang(_cpI18n), { emoji: emojis.ticketRename }));

    const nameInput = new TextInputBuilder()
      .setCustomId("ticket:rename_input")
      .setLabel(t('handlers.tkt_rename_label', getBotLang(_cpI18n)))
      .setPlaceholder(t('handlers.tkt_rename_ph', getBotLang(_cpI18n)))
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(100);

    const firstActionRow = new ActionRowBuilder().addComponents(nameInput);
    modal.addComponents(firstActionRow);

    await interaction.showModal(modal);
    return true;
  }

  return false;
}

module.exports = { handleTicketButtons };