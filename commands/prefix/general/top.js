const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags,
  AttachmentBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} = require('discord.js');
const { getTopUsers } = require('../../../systems/core/statsSystem');
const { attachV2Handler } = require('../../../handlers/v2Handler');
const { renderActivityImage } = require('../../../utils/features/leaderboardImage');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

function parsePeriod(value = '') {
  const lang = getBotLang(configProvider);
  value = String(value || '').trim().toLowerCase();
  if (['yesterday', 'أمس', 'امس'].includes(value)) {
    return { field: 'lastDaily', title: 'YESTERDAY', label: t('general.top_yesterday', lang) };
  }
  if (['today', 'day', 'daily', 'يوم', 'اليوم'].includes(value)) {
    return { field: 'daily', title: 'TODAY', label: t('general.top_today', lang) };
  }
  if (['week', 'weekly', 'اسبوع', 'أسبوع', 'هذاالأسبوع', 'هذا_الاسبوع'].includes(value)) {
    return { field: 'weekly', title: 'THIS WEEK', label: t('general.top_week', lang) };
  }
  if (['month', 'monthly', 'شهر', 'الشهر', 'الشهري', 'هذاالشهر', 'هذا_الشهر'].includes(value)) {
    return { field: 'monthly', title: 'THIS MONTH', label: t('general.top_month', lang) };
  }
  if (['all', 'total', 'alltime', 'عام', 'كامل', 'الكل', 'كل'].includes(value)) {
    return { field: 'total', title: 'ALL TIME', label: t('general.top_all', lang) };
  }
  return { field: 'total', title: 'ALL TIME', label: t('general.top_all', lang) };
}

async function getRows(guild, period, type = 'messages') {
  const users = await getTopUsers(guild.id, type, period.field, 30);
  if (!users.length) return [];

  const uncachedIds = users
    .map(u => u.userId)
    .filter(id => !guild.members.cache.has(id));

  if (uncachedIds.length > 0) {
    await Promise.all(uncachedIds.map(id => guild.members.fetch(id).catch(() => null)));
  }

  const rows = [];
  for (const row of users) {
    const member = guild.members.cache.get(row.userId);
    if (member && member.user?.bot) continue;

    if (type === 'voice') {
      const seconds = Math.floor(Number(row.voice?.[period.field] || 0) / 1000);
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      rows.push({ userId: row.userId, value: hours ? `${hours}h ${minutes}m` : `${minutes}m` });
    } else {
      rows.push({ userId: row.userId, value: Number(row.messages?.[period.field] || 0).toLocaleString('en-US') });
    }
  }
  return rows;
}

function addTransparentSeparator(container) {
  if (typeof container.addSeparatorComponents === 'function') {
    container.addSeparatorComponents({ type: 14, spacing: 1, divider: true });
    return;
  }
  container.addComponents({ type: 14, spacing: 1, divider: true });
}

function buildContainer(rows, page, period, dashboardBuffer, category, pageSize = 10) {
  const lang = getBotLang(configProvider);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const start = page * pageSize;
  const pageRows = rows.slice(start, start + pageSize);
  const container = new ContainerBuilder();
  const title = category === 'voice' ? t('general.top_voice_title', lang) : t('general.top_text_title', lang);
  const label = category === 'voice' ? t('general.top_voice_label', lang) : t('general.top_text_label', lang);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ◉ ${title} - ${period.title}`));
  addTransparentSeparator(container);
  if (!pageRows.length) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('general.top_no_data', lang)));
  } else {
    pageRows.forEach((row, index) => {
      const rank = start + index + 1;
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`✦ | #${rank} <@${row.userId}> - ${label}: **${row.value}**`));
      if (index < pageRows.length - 1) addTransparentSeparator(container);
    });
  }
  addTransparentSeparator(container);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t('general.top_page_footer', lang, { page: page + 1, total: totalPages, label: period.label })));
  if (dashboardBuffer) {
    addTransparentSeparator(container);
    const attachment = new MediaGalleryItemBuilder().setURL('attachment://activity-dashboard.png').setDescription('Server activity dashboard');
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(attachment));
    addTransparentSeparator(container);
  }
  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('top_prev').setLabel('‹').setStyle(ButtonStyle.Secondary).setDisabled(page <= 0),
    new ButtonBuilder().setCustomId('top_next').setLabel('›').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1),
  );
  container.addActionRowComponents(buttons);
  return { container, totalPages };
}

async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    const rawArgs = args.map(a => String(a || '').trim().toLowerCase());
    const isVoice = rawArgs.includes('voice') || rawArgs.includes('فويس') || rawArgs.includes('صوت');
    const category = isVoice ? 'voice' : 'text';

    const periodArg = rawArgs.find(a => !['voice', 'فويس', 'صوت', 'text', 'شات', 'كتابي', 'رسائل'].includes(a)) || '';
    const period = parsePeriod(periodArg);
    const guildId = configProvider.get('GUILD_ID');
    const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) {
      await message.reply(t('general.top_no_guild', lang)).catch(() => {});
      return;
    }
    const [rows, dashboardBuffer] = await Promise.all([
      getRows(guild, period, category === 'voice' ? 'voice' : 'messages'),
      renderActivityImage({ guild, metric: category }).catch(() => null),
    ]);
    let currentPage = 0;
    const { container } = buildContainer(rows, currentPage, period, dashboardBuffer, category);
    const files = dashboardBuffer ? [new AttachmentBuilder(dashboardBuffer, { name: 'activity-dashboard.png' })] : [];
    const reply = await message.reply({ components: [container], files, flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
    if (!reply) return;
    attachV2Handler({
      message: reply,
      allowedCustomIds: ['top_prev', 'top_next'],
      onRoute: async (interaction) => {
        if (interaction.user.id !== message.author.id) {
          await interaction.reply({ content: t('general.help_not_yours', lang), ephemeral: true });
          return null;
        }
        const lastPage = Math.max(0, Math.ceil(rows.length / 10) - 1);
        currentPage = interaction.customId === 'top_next' ? Math.min(lastPage, currentPage + 1) : Math.max(0, currentPage - 1);
        const { container: nextContainer } = buildContainer(rows, currentPage, period, dashboardBuffer, category);
        return {
          components: [nextContainer],
          files: dashboardBuffer ? [new AttachmentBuilder(dashboardBuffer, { name: 'activity-dashboard.png' })] : [],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        };
      },
    });
  } catch (error) {
    console.error('Error in top command:', error);
    await message.reply(t('general.top_error', lang)).catch(() => {});
  }
}

module.exports = {
  name: 'top',
  description: 'Display the server text and voice leaderboard with Components V2',
  aliases: ['leaderboard', 'lb', 'توب'],
  execute,
};
