const express = require('express');
const { ChannelType } = require('discord.js');
const { nanoid } = require('nanoid');
const configProvider = require('../../core/configProvider');
const { getCommonData } = require('../middlewares');
const CustomEmbed = require('../../../models/features/CustomEmbed');
const { buildComponentsV2Payload } = require('../../features/embeds/embedRenderer');

module.exports = (client, checkAdminMiddleware) => {
  const router = express.Router();

  router.get('/dashboard/embeds', checkAdminMiddleware, async (req, res) => {
    try {
      const commonData = await getCommonData(client);
      const guildId = configProvider.get('GUILD_ID') || client.guilds.cache.first()?.id;
      const guild = guildId ? client.guilds.cache.get(guildId) : null;

      const panels = guildId
        ? await CustomEmbed.find({ guildId }).sort({ updatedAt: -1 }).lean()
        : [];

      const textChannels = guild
        ? guild.channels.cache
            .filter((c) => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement)
            .sort((a, b) => a.position - b.position)
            .map((c) => ({ id: c.id, name: c.name }))
        : [];

      const guildRoles = guild
        ? guild.roles.cache
            .filter((r) => r.id !== guild.id && !r.managed)
            .sort((a, b) => b.position - a.position)
            .map((r) => ({ id: r.id, name: r.name, color: r.hexColor }))
        : [];

      res.render('embeds', {
        user: req.user,
        active: 'embeds',
        panels,
        textChannels,
        guildRoles,
        ...commonData,
      });
    } catch (err) {
      console.error('[Dashboard Embeds GET Error]', err);
      res.status(500).send('Internal Server Error');
    }
  });

  router.post('/api/embeds/save', checkAdminMiddleware, async (req, res) => {
    try {
      const guildId = configProvider.get('GUILD_ID') || client.guilds.cache.first()?.id;
      if (!guildId) return res.status(400).json({ ok: false, error: 'Guild not found' });

      const { panelId, name, accentColor, channelId, blocks, reactionRoles } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ ok: false, error: 'اسم الإيمبد مطلوب' });
      }

      const id = panelId && panelId.trim() ? panelId.trim() : nanoid(8);
      const sanitizedBlocks = Array.isArray(blocks) ? blocks : [];
      const sanitizedReactions = Array.isArray(reactionRoles)
        ? reactionRoles.filter((r) => r.emoji && r.roleId)
        : [];

      const doc = await CustomEmbed.findOneAndUpdate(
        { guildId, panelId: id },
        {
          $set: {
            name: name.trim(),
            accentColor: accentColor || '#5865F2',
            channelId: channelId || null,
            blocks: sanitizedBlocks,
            reactionRoles: sanitizedReactions,
            createdBy: req.user?.id || null,
          },
        },
        { upsert: true, returnDocument: 'after' }
      ).lean();

      res.json({ ok: true, panel: doc });
    } catch (err) {
      console.error('[Dashboard Embeds Save Error]', err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post('/api/embeds/send', checkAdminMiddleware, async (req, res) => {
    try {
      const guildId = configProvider.get('GUILD_ID') || client.guilds.cache.first()?.id;
      const { panelId, channelId } = req.body;
      const panel = await CustomEmbed.findOne({ guildId, panelId });
      if (!panel) return res.status(404).json({ ok: false, error: 'الإيمبد غير موجود' });

      const targetChannelId = channelId || panel.channelId;
      if (!targetChannelId) return res.status(400).json({ ok: false, error: 'يرجى تحديد الروم' });

      const channel = await client.channels.fetch(targetChannelId).catch(() => null);
      if (!channel || !channel.isTextBased()) {
        return res.status(404).json({ ok: false, error: 'الروم غير موجود أو لا يدعم الإرسال' });
      }

      const payload = buildComponentsV2Payload(panel);
      const sent = await channel.send(payload);

      if (Array.isArray(panel.reactionRoles)) {
        for (const rr of panel.reactionRoles) {
          if (rr.emoji) await sent.react(rr.emoji.trim()).catch(() => {});
        }
      }

      panel.channelId = channel.id;
      panel.messageId = sent.id;
      await panel.save();

      res.json({ ok: true, messageId: sent.id, channelId: channel.id });
    } catch (err) {
      console.error('[Dashboard Embeds Send Error]', err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post('/api/embeds/update', checkAdminMiddleware, async (req, res) => {
    try {
      const guildId = configProvider.get('GUILD_ID') || client.guilds.cache.first()?.id;
      const { panelId } = req.body;
      const panel = await CustomEmbed.findOne({ guildId, panelId });
      if (!panel) return res.status(404).json({ ok: false, error: 'الإيمبد غير موجود' });
      if (!panel.channelId || !panel.messageId) {
        return res.status(400).json({ ok: false, error: 'لم يتم إرسال هذا الإيمبد بعد. اضغط إرسال أولاً.' });
      }

      const channel = await client.channels.fetch(panel.channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) {
        return res.status(404).json({ ok: false, error: 'الروم غير موجود' });
      }

      const msg = await channel.messages.fetch(panel.messageId).catch(() => null);
      if (!msg) {
        return res.status(404).json({ ok: false, error: 'الرسالة غير موجودة (ربما تم حذفها)' });
      }

      const payload = buildComponentsV2Payload(panel);
      await msg.edit(payload);

      if (Array.isArray(panel.reactionRoles)) {
        for (const rr of panel.reactionRoles) {
          if (rr.emoji) await msg.react(rr.emoji.trim()).catch(() => {});
        }
      }

      res.json({ ok: true, messageId: msg.id });
    } catch (err) {
      console.error('[Dashboard Embeds Update Error]', err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post('/api/embeds/delete', checkAdminMiddleware, async (req, res) => {
    try {
      const guildId = configProvider.get('GUILD_ID') || client.guilds.cache.first()?.id;
      const { panelId } = req.body;
      await CustomEmbed.findOneAndDelete({ guildId, panelId });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  return router;
};

