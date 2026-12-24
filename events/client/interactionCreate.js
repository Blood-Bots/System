const { MessageFlags } = require("discord.js");
const path = require("path");
const fs = require("fs");
const emojis = require('../../data/emojis');
const configProvider = require('../../systems/core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');
const {
  handleTicketActions,
  handleTicketButtons,
  handleTicketModals,
} = require('../../handlers/interactions/ticketHandler');
const {
  handleTempVoiceInteraction,
  handleTempVoiceModal,
  handleTempVoiceMenu
} = require('../../systems/automation/tempVoice');
const {
  handleApplySelect,
  handleApplyActions,
  handleApplyButtons,
  handleApplyModals,
} = require('../../handlers/interactions/applyHandler');
const {
  handleGirlsApplyButtons,
  handleGirlsApplyModals,
  handleGirlsApplyActions,
  handleGirlsApplySelect,
} = require('../../handlers/interactions/girlsApplyHandler');
const { 
  handleAutoReplyDashboard 
} = require('../../handlers/interactions/autoReplyDashboardHandler');
module.exports = {
  name: "interactionCreate",
  async execute(interaction) {
    if (interaction.isButton()) {
      if (interaction.customId === 'system_git_update') {
        const { handleUpdateButton } = require('../../systems/core/autoUpdater');
        return await handleUpdateButton(interaction);
      }
      if (interaction.customId.startsWith('ticket_rate:')) {
        const { handleStaffRatingButton } = require('../../handlers/interactions/staffRatingHandler');
        return await handleStaffRatingButton(interaction);
      }
      if (interaction.customId.startsWith('ticket_feedback:')) {
        const { handleStaffFeedbackButton } = require('../../handlers/interactions/staffRatingHandler');
        return await handleStaffFeedbackButton(interaction);
      }
    }
    if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_ticket_feedback:')) {
      const { handleStaffFeedbackModal } = require('../../handlers/interactions/staffRatingHandler');
      return await handleStaffFeedbackModal(interaction);
    }

    if (!interaction.guild) {
      if (interaction.isChatInputCommand() || interaction.isButton() || interaction.isStringSelectMenu() || interaction.isChannelSelectMenu?.() || interaction.isModalSubmit()) {
        await interaction.reply({
          content: `${emojis.error} ${t("events.bot_guild_only", getBotLang(configProvider))}`,
          flags: 64
        }).catch(() => {});
      }
      return;
    }

    if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isChannelSelectMenu?.()) {
      const { handleProtectionInteractions } = require('../../handlers/interactions/protectionInteractionHandler');
      if (await handleProtectionInteractions(interaction).catch((err) => { console.error('Protection Interaction Error:', err); return false; })) return;
      const { handleCustomEmbedInteraction } = require('../../handlers/interactions/customEmbedHandler');
      if (await handleCustomEmbedInteraction(interaction).catch((err) => { console.error('CustomEmbed Interaction Error:', err); return false; })) return;
    }

    if (interaction.isStringSelectMenu() || interaction.isChannelSelectMenu?.()) {
      try {
        if (interaction.customId.startsWith('edit-log:')) {
          const editLog = require('../../commands/prefix/system/edit-log');
          return await editLog.handleInteraction(interaction);
        }
        if (interaction.customId.startsWith("autodash:")) {
          if (await handleAutoReplyDashboard(interaction)) return;
        }
        if (interaction.customId === "ticket:actions") {
          await handleTicketActions(interaction);
          return;
        }
        if (interaction.customId === "apply:select") {
          await handleApplySelect(interaction);
          return;
        }
        if (interaction.customId === "apply:actions") {
          await handleApplyActions(interaction);
          return;
        }
        if (interaction.customId === "girls_apply:select") {
          await handleGirlsApplySelect(interaction);
          return;
        }
        if (interaction.customId === "girls_apply:actions") {
          await handleGirlsApplyActions(interaction);
          return;
        }
        if (interaction.customId.startsWith("nitro-next-level-select:")) {
          const { handleNitroSelect } = require('../../handlers/interactions/nitroHandler');
          await handleNitroSelect(interaction);
          return;
        }
        if (await handleTempVoiceMenu(interaction)) {
          return;
        }
        if (interaction.customId === "ticket:create") {
          const { createTicket } = require('../../systems/tickets/ticketSystem');
          const { buildTicketPanel } = require('../../ui/containers/ticketPanel');
          const lang = getBotLang(configProvider);
          const ticketType = interaction.values[0];
          const blacklistRole = configProvider.get("TICKET_BLACKLIST_ROLE_ID");
          if (blacklistRole && interaction.member.roles.cache.has(blacklistRole)) {
            return await interaction.reply({
              content: `${emojis.warning} ${t("events.ticket_blacklisted", lang)}`,
              flags: MessageFlags.Ephemeral,
            });
          }
          await interaction.deferUpdate();
          const panel = buildTicketPanel();
          const imagePath = path.join(__dirname, "..", "..", "assets", "support.png");
          const hasImage = fs.existsSync(imagePath);
          await interaction.editReply({
            flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
            components: [panel],
            files: hasImage ? [{ attachment: imagePath, name: "support.png" }] : [],
          });
          const ticketChannel = await createTicket({
            guild: interaction.guild,
            user: interaction.user,
            ticketType,
          });
          if (ticketChannel === "DUPLICATE") {
            return await interaction.followUp({
              content: `${emojis.error} ${t("events.ticket_duplicate", lang)}`,
              flags: MessageFlags.Ephemeral,
            });
          }
          return await interaction.followUp({
            content: `${emojis.success} ${t("events.ticket_created", lang, { channel: ticketChannel, type: ticketType })}`,
            flags: MessageFlags.Ephemeral,
          });
        }
      } catch (error) {
        if (error.code !== "EAI_AGAIN" && error.code !== "UND_ERR_CONNECT_TIMEOUT") {
          console.error("Error handling string select menu:", error);
        }
        const errLang = getBotLang(configProvider);
        if (!interaction.replied && !interaction.deferred) {
          await interaction
            .reply({
              content: `${emojis.error} ${t("events.menu_error", errLang)}`,
              flags: MessageFlags.Ephemeral,
            })
            .catch(() => { });
        } else if (interaction.deferred && !interaction.replied) {
          await interaction
            .editReply({
              content: `${emojis.error} ${t("events.menu_error", errLang)}`,
            })
            .catch(() => { });
        }
      }
    }
    if (interaction.isButton()) {
      try {
        if (interaction.customId.startsWith('edit-log:')) {
          const editLog = require('../../commands/prefix/system/edit-log');
          return await editLog.handleInteraction(interaction);
        }
        if (interaction.customId === "azkar_counter_btn") {
          return await interaction.reply({
            content: t("events.azkar_counter_reply", getBotLang(configProvider)),
            flags: MessageFlags.Ephemeral
          });
        }
        if (interaction.customId === "responsibilities:open") {
          const lang = getBotLang(configProvider);
          const { createResponsibilitiesTicket } = require('../../systems/moderation/responsibilitiesSystem');
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const result = await createResponsibilitiesTicket({
            guild: interaction.guild,
            user: interaction.user
          });
          if (result === "DUPLICATE") {
            return await interaction.editReply({
              content: `${emojis.error} ${t("events.apply_duplicate", lang)}`,
              flags: MessageFlags.Ephemeral
            });
          }
          return await interaction.editReply({
            content: `${emojis.success} ${t("events.apply_opened", lang, { channel: result })}`,
            flags: MessageFlags.Ephemeral
          });
        }
        if (interaction.customId.startsWith("apply:")) {
          if (await handleApplyButtons(interaction)) {
            return;
          }
        }
        if (interaction.customId.startsWith("girls_apply:")) {
          if (await handleGirlsApplyButtons(interaction)) {
            return;
          }
        }
        if (interaction.customId.startsWith("support:")) {
          if (await handleApplyButtons(interaction)) {
            return;
          }
        }
        if (interaction.customId.startsWith("staff:")) {
          const {
            handleStaffButtons,
          } = require('../../handlers/interactions/staffHandler');
          if (await handleStaffButtons(interaction)) {
            return;
          }
        }
        if (interaction.customId.startsWith("ads:")) {
          const {
            handleAdsButtons,
          } = require('../../handlers/interactions/adsHandler');
          await handleAdsButtons(interaction);
          return;
        }
        if (await handleTicketButtons(interaction)) {
          return;
        }

        if (interaction.customId.startsWith("autodash:")) {
          if (await handleAutoReplyDashboard(interaction)) {
            return;
          }
        }
        if (await handleTempVoiceInteraction(interaction)) {
          return;
        }
      } catch (error) {
        if (error.code !== "EAI_AGAIN" && error.code !== "UND_ERR_CONNECT_TIMEOUT") {
          console.error("Error handling button interaction:", error);
        }
        const errLang = getBotLang(configProvider);
        if (!interaction.replied && !interaction.deferred) {
          await interaction
            .reply({
              content: `${emojis.error} ${t("events.button_error", errLang)}`,
              flags: MessageFlags.Ephemeral,
            })
            .catch(() => { });
        } else if (interaction.deferred && !interaction.replied) {
          await interaction
            .editReply({
              content: `${emojis.error} ${t("events.button_error", errLang)}`,
            })
            .catch(() => { });
        }
      }
    }
    if (interaction.isModalSubmit()) {
      try {
        if (interaction.customId.startsWith("autodash:")) {
            if (await handleAutoReplyDashboard(interaction)) return;
        }
        if (await handleTempVoiceModal(interaction)) {
            return;
        }
        if (await handleTicketModals(interaction)) {
          return;
        }
        if (interaction.customId.startsWith("apply:")) {
          await handleApplyModals(interaction);
          return;
        }
        if (interaction.customId.startsWith("girls_apply:")) {
          await handleGirlsApplyModals(interaction);
          return;
        }
        if (interaction.customId.startsWith("support:")) {
          await handleApplyModals(interaction);
          return;
        }
      } catch (error) {
        if (error.code !== "EAI_AGAIN" && error.code !== "UND_ERR_CONNECT_TIMEOUT") {
          console.error("Error handling modal interaction:", error);
        }
        const errLang = getBotLang(configProvider);
        if (!interaction.replied && !interaction.deferred) {
          await interaction
            .reply({
              content: `${emojis.error} ${t("events.modal_error", errLang)}`,
              flags: MessageFlags.Ephemeral,
            })
            .catch(() => { });
        } else if (interaction.deferred && !interaction.replied) {
          await interaction
            .editReply({
              content: `${emojis.error} ${t("events.modal_error", errLang)}`,
            })
            .catch(() => { });
        }
      }
    }
    if (interaction.isAutocomplete()) {
      const commandName = interaction.commandName;
      const slashDir = path.join(__dirname, "..", "..", "commands", "slash");
      const commandPath = path.join(slashDir, `${commandName}.js`);
      if (require("fs").existsSync(commandPath)) {
        try {
          const command = require(commandPath);
          if (command.autocomplete) {
            await command.autocomplete(interaction);
          }
        } catch (error) {
          console.error(
            `Error handling autocomplete for ${commandName}:`,
            error
          );
        }
      } else {
        const command = interaction.client.slashCommands?.get(commandName);
        if (command && command.autocomplete) {
          try {
            await command.autocomplete(interaction);
          } catch (e) {
            console.error(`Autocomplete error ${commandName}`, e);
          }
        }
      }
      return;
    }
    if (interaction.isChatInputCommand()) {
      const { t, getBotLang } = require('../../utils/core/i18n');
      const lang = getBotLang(configProvider);
      const commandName = interaction.commandName;
      const disabledCommands = configProvider.get("DISABLED_COMMANDS") || [];
      if (disabledCommands.includes(commandName)) {
        return interaction.reply({
          content: `${emojis.error} ${t("events.cmd_disabled", lang)}`,
          flags: MessageFlags.Ephemeral,
        });
      }
      
      const { checkCommandPermissions } = require('../../handlers/commandHandler');
      if (!checkCommandPermissions(interaction.member, interaction.channel, commandName)) {
        return interaction.reply({
          content: `${emojis.error} ${t("events.cmd_no_perm", lang)}`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const { checkCommandUsageLimit, recordCommandUsage } = require('../../systems/moderation/commandUsageLimit');
      const usageCheck = await checkCommandUsageLimit(interaction.member, commandName);
      if (!usageCheck.allowed) {
        return interaction.reply({
          content: `${emojis.error} لقد استهلكت الحد اليومي لاستخدام أمر **${usageCheck.commandName}** (**${usageCheck.used}/${usageCheck.limit}**).`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const command = interaction.client.slashCommands?.get(commandName);
      if (!command) {
        return interaction.reply({
          content: `${emojis.error} ${t("events.cmd_not_found", lang)}`,
          flags: MessageFlags.Ephemeral,
        });
      }
      try {
        if (command.slashExecute) {
          await command.slashExecute(interaction);
          await recordCommandUsage(interaction.member, commandName);
          const { logCommandUsage } = require('../../utils/core/logger');
          const args = interaction.options.data
            .map((opt) => `${opt.name}:${opt.value}`)
            .join(" ");
          logCommandUsage(interaction.client, {
            user: interaction.user,
            commandName: commandName,
            channelName: interaction.channel?.name || "Unknown",
            guildName: interaction.guild ? interaction.guild.name : "DM",
            args: args,
            type: "Slash",
          });

          const cmdConfig = configProvider.get(`CMD_CONFIG_${commandName.toLowerCase()}`) || {};
          if (cmdConfig.autoDeleteReply) {
            const duration = (cmdConfig.autoDeleteReplyDuration || 5) * 1000;
            setTimeout(async () => {
              try {
                const reply = await interaction.fetchReply().catch(() => null);
                if (reply) {
                  await reply.delete().catch(() => {});
                }
              } catch (e) {}
            }, duration);
          }
        } else {
          await interaction.reply({
            content: `${emojis.error} ${t("events.cmd_not_slash", lang)}`,
            flags: MessageFlags.Ephemeral,
          });
        }
      } catch (error) {
        if (error?.code === 10062 || error?.code === 40060) return;
        console.error(`Error executing ${commandName}:`, error);
        const errorMessage = {
          content: `${emojis.error} ${t("events.cmd_error", lang)}`,
          flags: MessageFlags.Ephemeral,
        };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(errorMessage).catch(() => {});
        } else {
          await interaction.reply(errorMessage).catch(() => {});
        }
      }
    }
  },
};
