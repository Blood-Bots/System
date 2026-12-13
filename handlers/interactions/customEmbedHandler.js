const { MessageFlags } = require('discord.js');
const CustomEmbed = require('../../models/features/CustomEmbed');
const { buildResponsePayload } = require('../../systems/features/embeds/embedRenderer');

async function handleCustomEmbedInteraction(interaction) {
  if (interaction.isButton() && interaction.customId.startsWith('cembed_btn:')) {
    const [, panelId, blockId, btnId] = interaction.customId.split(':');
    const panel = await CustomEmbed.findOne({ guildId: interaction.guild.id, panelId });
    if (!panel) {
      await interaction.reply({ content: '❌ هذا الإيمبد لم يعد موجوداً.', flags: MessageFlags.Ephemeral }).catch(() => {});
      return true;
    }

    const block = panel.blocks.find((b) => b.id === blockId && b.type === 'buttons');
    const btn = block?.buttons?.find((b) => b.id === btnId);
    if (!btn) {
      await interaction.reply({ content: '❌ هذا الزر لم يعد موجوداً.', flags: MessageFlags.Ephemeral }).catch(() => {});
      return true;
    }

    let roleActionText = '';
    if (btn.roleId && interaction.member) {
      try {
        const hasRole = interaction.member.roles.cache.has(btn.roleId);
        if (hasRole) {
          await interaction.member.roles.remove(btn.roleId);
          roleActionText = `🗑️ تم سحب الرول <@&${btn.roleId}> منك.`;
        } else {
          await interaction.member.roles.add(btn.roleId);
          roleActionText = `✅ تم إعطاؤك الرول <@&${btn.roleId}>.`;
        }
      } catch (err) {
        roleActionText = '❌ تعذر تعديل الرول (تأكد من صلاحيات البوت وترتيب الرولات).';
      }
    }

    const payload = buildResponsePayload(btn.response);
    const hasCustomText = btn.response?.content || btn.response?.title || btn.response?.description || btn.response?.imageUrl;
    if (roleActionText && !hasCustomText) {
      payload.content = roleActionText;
    } else if (roleActionText && payload.content) {
      payload.content = `${roleActionText}\n${payload.content}`;
    } else if (roleActionText && !payload.content) {
      payload.content = roleActionText;
    }

    await interaction.reply(payload).catch(() => {});
    return true;
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith('cembed_sel:')) {
    const [, panelId, blockId] = interaction.customId.split(':');
    const panel = await CustomEmbed.findOne({ guildId: interaction.guild.id, panelId });
    if (!panel) {
      await interaction.reply({ content: '❌ هذا الإيمبد لم يعد موجوداً.', flags: MessageFlags.Ephemeral }).catch(() => {});
      return true;
    }

    const block = panel.blocks.find((b) => b.id === blockId && b.type === 'select');
    if (!block) {
      await interaction.reply({ content: '❌ هذه القائمة لم تعد موجودة.', flags: MessageFlags.Ephemeral }).catch(() => {});
      return true;
    }

    const selectedId = interaction.values[0];
    const option = block.options.find((o) => o.id === selectedId);
    if (!option) {
      await interaction.reply({ content: '❌ هذا الخيار لم يعد موجوداً.', flags: MessageFlags.Ephemeral }).catch(() => {});
      return true;
    }

    const payload = buildResponsePayload(option.response);
    await interaction.reply(payload).catch(() => {});
    return true;
  }

  return false;
}

module.exports = { handleCustomEmbedInteraction };

