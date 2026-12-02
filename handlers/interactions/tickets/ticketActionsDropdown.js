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
const { closeTicket, renameTicket, getTicketData, canManageTicket } = require('../../../systems/tickets/ticketSystem');

async function handleTicketActions(interaction) {
  const blacklistRole = configProvider.get("TICKET_BLACKLIST_ROLE_ID");
  if (blacklistRole && interaction.member.roles.cache.has(blacklistRole)) {
    return await interaction.reply({
      content: t('handlers.tkt_blacklisted', getBotLang(_cpI18n), { emoji: emojis.warning }),
      flags: MessageFlags.Ephemeral,
    });
  }

  const ticketData = await getTicketData(interaction.channel);
  if (ticketData) {
    const isStaff = canManageTicket(interaction.member, ticketData, true);
    if (!isStaff) {
      await interaction.deferUpdate().catch(() => {});
      return await interaction.followUp({
        content: t('handlers.tkt_staff_only', getBotLang(_cpI18n), { emoji: emojis.error }),
        flags: MessageFlags.Ephemeral,
      });
    }
  }

  const value = interaction.values[0];
  const menuResponses = require("../../../data/ticketMenuResponses");
  const selectedOption = menuResponses.find((opt) => opt.value === value);

  const selectMenuOptions = menuResponses.map((option) => ({
    label: option.label,
    value: option.value,
    emoji: option.emoji || undefined,
  }));

  const selectMenu = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("ticket:actions")
      .setPlaceholder("Select an option")
      .addOptions(selectMenuOptions)
  );

  const closeButton = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket:close")
      .setLabel("Close")
      .setEmoji(emojis.closeAnimated)
      .setStyle(ButtonStyle.Danger)
  );

  const originalMessage = interaction.message;

  let container;
  try {
    const fetchedMessage = await interaction.channel.messages.fetch(
      originalMessage.id
    );

    const mediaItem = new MediaGalleryItemBuilder()
      .setURL("attachment://support.png")
      .setDescription("SUPPORT");
    const media = new MediaGalleryBuilder().addItems(mediaItem);

    container = new ContainerBuilder()
      .addMediaGalleryComponents(media)
      .addActionRowComponents(selectMenu)
      .addActionRowComponents(closeButton);

    if (fetchedMessage.components && fetchedMessage.components.length > 0) {
      const containerData = fetchedMessage.components[0];
      if (containerData && containerData.components) {
        const textDisplay = containerData.components.find((c) => c.type === 4);
        if (textDisplay && textDisplay.content) {
          container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(textDisplay.content)
          );
        }
      }
    }
  } catch (error) {
    const mediaItem = new MediaGalleryItemBuilder()
      .setURL("attachment://support.png")
      .setDescription("SUPPORT");
    const media = new MediaGalleryBuilder().addItems(mediaItem);

    container = new ContainerBuilder()
      .addMediaGalleryComponents(media)
      .addActionRowComponents(selectMenu)
      .addActionRowComponents(closeButton);
  }

  if (value === "rename") {
    const modal = new ModalBuilder()
      .setCustomId("ticket:rename_modal")
      .setTitle(t('handlers.tkt_rename_title', getBotLang(_cpI18n), { emoji: emojis.ticketRename }));

    const nameInput = new TextInputBuilder()
      .setCustomId("ticket:rename_input")
      .setLabel(t('handlers.tkt_rename_label', getBotLang(_cpI18n)))
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(100);

    const firstActionRow = new ActionRowBuilder().addComponents(nameInput);
    modal.addComponents(firstActionRow);

    await interaction.showModal(modal).catch(err => {
      if (err.code !== 40060) throw err;
    });
    return;
  }

  if (value === "add") {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferUpdate().catch(err => {
        if (err.code !== 40060) throw err;
      });
    }

    const prefix = configProvider.get("PREFIX") || "!";
    const { MessageFlags } = require("discord.js");
    await interaction.followUp({
      content: t('handlers.tkt_add_hint', getBotLang(_cpI18n), { emoji: emojis.error, prefix }),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (selectedOption && selectedOption.response) {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferUpdate().catch(err => {
        if (err.code !== 40060) throw err;
      });
    }

    await interaction.followUp({
      content: selectedOption.response,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferUpdate().catch(err => {
      if (err.code !== 40060) throw err;
    });
  }
}

module.exports = { handleTicketActions };