const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');

const BUTTON_STYLE_MAP = {
  Primary: ButtonStyle.Primary,
  Secondary: ButtonStyle.Secondary,
  Success: ButtonStyle.Success,
  Danger: ButtonStyle.Danger,
};

function parseHexColor(hex) {
  if (!hex || typeof hex !== 'string') return 0x5865f2;
  const cleaned = hex.replace('#', '').trim();
  const parsed = parseInt(cleaned, 16);
  return Number.isNaN(parsed) ? 0x5865f2 : parsed;
}

/**
 * Builds a Discord Components V2 message payload from a CustomEmbed document.
 * Each block is placed on its own line with a SeparatorBuilder between blocks.
 */
function buildComponentsV2Payload(panel) {
  const container = new ContainerBuilder()
    .setAccentColor(parseHexColor(panel.accentColor));

  const blocks = Array.isArray(panel.blocks) ? panel.blocks : [];
  let addedAny = false;

  for (const block of blocks) {
    if (addedAny) {
      container.addSeparatorComponents(
        new SeparatorBuilder()
          .setDivider(true)
          .setSpacing(SeparatorSpacingSize.Small)
      );
    }

    if (block.type === 'text' && block.content) {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(block.content)
      );
      addedAny = true;
    } else if (block.type === 'image' && block.imageUrl) {
      container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(block.imageUrl)
        )
      );
      addedAny = true;
    } else if (block.type === 'buttons' && Array.isArray(block.buttons) && block.buttons.length > 0) {
      const row = new ActionRowBuilder();
      for (const btn of block.buttons.slice(0, 5)) {
        const button = new ButtonBuilder()
          .setCustomId(`cembed_btn:${panel.panelId}:${block.id}:${btn.id}`)
          .setLabel(btn.label || 'Button')
          .setStyle(BUTTON_STYLE_MAP[btn.style] || ButtonStyle.Primary);

        if (btn.emoji) {
          button.setEmoji(btn.emoji);
        }
        row.addComponents(button);
      }
      container.addActionRowComponents(row);
      addedAny = true;
    } else if (block.type === 'select' && Array.isArray(block.options) && block.options.length > 0) {
      const menu = new StringSelectMenuBuilder()
        .setCustomId(`cembed_sel:${panel.panelId}:${block.id}`)
        .setPlaceholder(block.placeholder || 'اختر خياراً...')
        .setMinValues(Math.max(1, Math.min(block.minValues || 1, block.options.length)))
        .setMaxValues(Math.max(1, Math.min(block.maxValues || 1, block.options.length)));

      const menuOptions = block.options.slice(0, 25).map((opt) => {
        const option = new StringSelectMenuOptionBuilder()
          .setLabel(opt.label || 'Option')
          .setValue(opt.id);
        if (opt.description) option.setDescription(opt.description.slice(0, 100));
        if (opt.emoji) option.setEmoji(opt.emoji);
        return option;
      });

      menu.addOptions(menuOptions);
      container.addActionRowComponents(new ActionRowBuilder().addComponents(menu));
      addedAny = true;
    }
  }

  if (!addedAny) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`**${panel.name}**\n*(لا توجد عناصر مضافة بعد)*`)
    );
  }

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  };
}

/**
 * Builds the reply payload when a user clicks a button or selects a menu option.
 */
function buildResponsePayload(response = {}) {
  const payload = {};
  if (response.ephemeral !== false) {
    payload.flags = MessageFlags.Ephemeral;
  }

  if (response.content) {
    payload.content = response.content;
  }

  const hasEmbedFields =
    response.title ||
    response.description ||
    response.imageUrl ||
    response.thumbnailUrl;

  if (hasEmbedFields) {
    const embed = new EmbedBuilder().setColor(parseHexColor(response.color));
    if (response.title) embed.setTitle(response.title);
    if (response.description) embed.setDescription(response.description);
    if (response.imageUrl) embed.setImage(response.imageUrl);
    if (response.thumbnailUrl) embed.setThumbnail(response.thumbnailUrl);
    payload.embeds = [embed];
  }

  if (!payload.content && !payload.embeds) {
    payload.content = 'تم استلام تفاعلك!';
  }

  return payload;
}

module.exports = {
  buildComponentsV2Payload,
  buildResponsePayload,
  parseHexColor,
};

