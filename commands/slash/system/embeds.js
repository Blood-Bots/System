const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
} = require('discord.js');
const { nanoid } = require('nanoid');
const CustomEmbed = require('../../../models/features/CustomEmbed');
const { buildComponentsV2Payload } = require('../../../systems/features/embeds/embedRenderer');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('embeds')
    .setDescription('نظام إنشاء وإدارة إيمبدات Components V2 مع أزرار وقوائم اختيار')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('create')
        .setDescription('إنشاء إيمبد Components V2 جديد')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('اسم الإيمبد').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('color').setDescription('لون الإطار (مثال: #5865F2)').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('add-text')
        .setDescription('إضافة سطر نص داخل الإيمبد')
        .addStringOption((opt) =>
          opt.setName('panel_id').setDescription('معرف الإيمبد (panelId)').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('content').setDescription('النص المراد إضافته').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('add-image')
        .setDescription('إضافة صورة داخل الإيمبد')
        .addStringOption((opt) =>
          opt.setName('panel_id').setDescription('معرف الإيمبد (panelId)').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('image_url').setDescription('رابط الصورة').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('add-button')
        .setDescription('إضافة زر مع الرد الخاص به')
        .addStringOption((opt) =>
          opt.setName('panel_id').setDescription('معرف الإيمبد (panelId)').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('label').setDescription('اسم الزر').setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('style')
            .setDescription('لون الزر')
            .setRequired(false)
            .addChoices(
              { name: 'أزرق (Primary)', value: 'Primary' },
              { name: 'رمادي (Secondary)', value: 'Secondary' },
              { name: 'أخضر (Success)', value: 'Success' },
              { name: 'أحمر (Danger)', value: 'Danger' }
            )
        )
        .addStringOption((opt) =>
          opt.setName('emoji').setDescription('إيموجي الزر').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_content').setDescription('نص الرد عند الضغط').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_title').setDescription('عنوان إيمبد الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_description').setDescription('وصف إيمبد الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_image').setDescription('رابط صورة كبيرة في الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_thumbnail').setDescription('رابط صورة مصغرة في الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_color').setDescription('لون إيمبد الرد (مثال: #5865F2)').setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt.setName('ephemeral').setDescription('هل الرد يظهر للمستخدم فقط؟ (افتراضي: نعم)').setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt.setName('new_row').setDescription('وضع الزر في سطر جديد منفصل').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('add-select')
        .setDescription('إضافة قائمة اختيار (Select Menu) في سطر جديد')
        .addStringOption((opt) =>
          opt.setName('panel_id').setDescription('معرف الإيمبد (panelId)').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('placeholder').setDescription('النص الظاهر قبل الاختيار').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('add-select-option')
        .setDescription('إضافة خيار داخل قائمة الاختيار مع الرد الخاص به')
        .addStringOption((opt) =>
          opt.setName('panel_id').setDescription('معرف الإيمبد (panelId)').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('label').setDescription('اسم الخيار').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('description').setDescription('وصف قصير للخيار').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('emoji').setDescription('إيموجي الخيار').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_content').setDescription('نص الرد عند اختيار هذا العنصر').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_title').setDescription('عنوان إيمبد الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_description').setDescription('وصف إيمبد الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_image').setDescription('رابط صورة كبيرة في الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_thumbnail').setDescription('رابط صورة مصغرة في الرد').setRequired(false)
        )
        .addStringOption((opt) =>
          opt.setName('reply_color').setDescription('لون إيمبد الرد (مثال: #5865F2)').setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt.setName('ephemeral').setDescription('هل الرد يظهر للمستخدم فقط؟ (افتراضي: نعم)').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('send')
        .setDescription('إرسال الإيمبد إلى روم معين')
        .addStringOption((opt) =>
          opt.setName('panel_id').setDescription('معرف الإيمبد (panelId)').setRequired(true)
        )
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('الروم المراد الإرسال إليه')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('عرض جميع الإيمبدات المحفوظة في السيرفر')
    )
    .addSubcommand((sub) =>
      sub
        .setName('delete')
        .setDescription('حذف إيمبد')
        .addStringOption((opt) =>
          opt.setName('panel_id').setDescription('معرف الإيمبد (panelId)').setRequired(true)
        )
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'create') {
      const name = interaction.options.getString('name');
      const color = interaction.options.getString('color') || '#5865F2';
      const panelId = nanoid(8);

      await CustomEmbed.create({
        guildId,
        panelId,
        name,
        accentColor: color,
        blocks: [],
        createdBy: interaction.user.id,
      });

      return interaction.reply({
        content: `✅ تم إنشاء الإيمبد **${name}** بنجاح!\n🆔 معرف الإيمبد: \`${panelId}\`\nاستخدم \`/embeds add-text\` و \`/embeds add-button\` و \`/embeds add-select\` لإضافة العناصر، ثم \`/embeds send\` لإرساله.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'list') {
      const panels = await CustomEmbed.find({ guildId }).sort({ createdAt: -1 }).limit(25);
      if (!panels.length) {
        return interaction.reply({ content: 'لا توجد إيمبدات محفوظة في هذا السيرفر.', flags: MessageFlags.Ephemeral });
      }
      const lines = panels.map(
        (p, i) => `${i + 1}. **${p.name}** — \`${p.panelId}\` (${p.blocks.length} عناصر)`
      );
      return interaction.reply({ content: lines.join('\n'), flags: MessageFlags.Ephemeral });
    }

    if (sub === 'delete') {
      const panelId = interaction.options.getString('panel_id');
      const deleted = await CustomEmbed.findOneAndDelete({ guildId, panelId });
      if (!deleted) {
        return interaction.reply({ content: '❌ لم يتم العثور على إيمبد بهذا المعرف.', flags: MessageFlags.Ephemeral });
      }
      return interaction.reply({ content: `🗑️ تم حذف الإيمبد **${deleted.name}** (\`${panelId}\`).`, flags: MessageFlags.Ephemeral });
    }

    const panelId = interaction.options.getString('panel_id');
    const panel = await CustomEmbed.findOne({ guildId, panelId });
    if (!panel) {
      return interaction.reply({ content: '❌ لم يتم العثور على إيمبد بهذا المعرف.', flags: MessageFlags.Ephemeral });
    }

    if (sub === 'add-text') {
      const content = interaction.options.getString('content');
      panel.blocks.push({ id: nanoid(6), type: 'text', content });
      await panel.save();
      return interaction.reply({ content: `✅ تم إضافة النص إلى **${panel.name}** (\`${panelId}\`).`, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'add-image') {
      const imageUrl = interaction.options.getString('image_url');
      panel.blocks.push({ id: nanoid(6), type: 'image', imageUrl });
      await panel.save();
      return interaction.reply({ content: `✅ تم إضافة الصورة إلى **${panel.name}** (\`${panelId}\`).`, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'add-button') {
      const label = interaction.options.getString('label');
      const style = interaction.options.getString('style') || 'Primary';
      const emoji = interaction.options.getString('emoji') || '';
      const newRow = interaction.options.getBoolean('new_row') ?? false;

      const response = {
        content: interaction.options.getString('reply_content') || '',
        title: interaction.options.getString('reply_title') || '',
        description: interaction.options.getString('reply_description') || '',
        imageUrl: interaction.options.getString('reply_image') || '',
        thumbnailUrl: interaction.options.getString('reply_thumbnail') || '',
        color: interaction.options.getString('reply_color') || '#5865F2',
        ephemeral: interaction.options.getBoolean('ephemeral') ?? true,
      };

      const btnObj = { id: nanoid(6), label, style, emoji, response };
      const lastBlock = panel.blocks[panel.blocks.length - 1];

      if (!newRow && lastBlock && lastBlock.type === 'buttons' && lastBlock.buttons.length < 5) {
        lastBlock.buttons.push(btnObj);
      } else {
        panel.blocks.push({ id: nanoid(6), type: 'buttons', buttons: [btnObj] });
      }

      await panel.save();
      return interaction.reply({ content: `✅ تم إضافة الزر **${label}** إلى **${panel.name}** (\`${panelId}\`).`, flags: MessageFlags.Ephemeral });
    }

    if (sub === 'add-select') {
      const placeholder = interaction.options.getString('placeholder') || 'اختر خياراً...';
      panel.blocks.push({
        id: nanoid(6),
        type: 'select',
        placeholder,
        options: [],
      });
      await panel.save();
      return interaction.reply({
        content: `✅ تم إضافة قائمة اختيار جديدة إلى **${panel.name}** (\`${panelId}\`).\nاستخدم \`/embeds add-select-option\` لإضافة الخيارات.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'add-select-option') {
      const selectBlock = [...panel.blocks].reverse().find((b) => b.type === 'select');
      if (!selectBlock) {
        return interaction.reply({
          content: '❌ لا توجد قائمة اختيار في هذا الإيمبد بعد. استخدم `/embeds add-select` أولاً.',
          flags: MessageFlags.Ephemeral,
        });
      }
      if (selectBlock.options.length >= 25) {
        return interaction.reply({ content: '❌ الحد الأقصى لخيارات القائمة الواحدة هو 25 خياراً.', flags: MessageFlags.Ephemeral });
      }

      const label = interaction.options.getString('label');
      const description = interaction.options.getString('description') || '';
      const emoji = interaction.options.getString('emoji') || '';
      const response = {
        content: interaction.options.getString('reply_content') || '',
        title: interaction.options.getString('reply_title') || '',
        description: interaction.options.getString('reply_description') || '',
        imageUrl: interaction.options.getString('reply_image') || '',
        thumbnailUrl: interaction.options.getString('reply_thumbnail') || '',
        color: interaction.options.getString('reply_color') || '#5865F2',
        ephemeral: interaction.options.getBoolean('ephemeral') ?? true,
      };

      selectBlock.options.push({ id: nanoid(6), label, description, emoji, response });
      await panel.save();
      return interaction.reply({
        content: `✅ تم إضافة الخيار **${label}** إلى قائمة الاختيار في **${panel.name}** (\`${panelId}\`).`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (sub === 'send') {
      const channel = interaction.options.getChannel('channel') || interaction.channel;
      const payload = buildComponentsV2Payload(panel);
      const sent = await channel.send(payload);
      panel.channelId = channel.id;
      panel.messageId = sent.id;
      await panel.save();
      return interaction.reply({
        content: `✅ تم إرسال الإيمبد **${panel.name}** في ${channel}.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};

