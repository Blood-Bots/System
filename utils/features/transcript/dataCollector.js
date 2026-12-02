const TicketMessage = require('../../../models/tickets/TicketMessage');

async function recordTicketMessage(message) {
  if (!message) return;
  const guild = message.guild;
  const channel = message.channel;
  const author = message.author;
  if (!guild || !channel || !author) return;

  try {
    const { getTicketData } = require('../../../systems/tickets/ticketSystem');
    const isTicket = await getTicketData(channel);
    if (!isTicket) return;

    if (!author.bot) {
      try {
        const { clearInactivityWarning } = require('../../../systems/tickets/ticketInactivityChecker');
        clearInactivityWarning(channel.id);
      } catch (_) {}
      if (isTicket.claimedBy === author.id) {
        try {
          const { markClaimResponded } = require('../../../systems/tickets/core/ticketUtils');
          markClaimResponded(channel.id, author.id);
        } catch (_) {}
      }
    }

    if (!author.bot && author.id !== isTicket.userId) {
      try {
        const TicketStats = require('../../../models/tickets/TicketStats');
        const createdAt = isTicket.createdAt ? new Date(isTicket.createdAt).getTime() : channel.createdTimestamp;
        const diffSeconds = Math.max(1, Math.round((Date.now() - createdAt) / 1000));
        await TicketStats.findOneAndUpdate(
          { channelId: channel.id, $or: [{ firstResponseAt: null }, { firstResponseAt: { $exists: false } }] },
          {
            $set: {
              firstResponseBy: author.id,
              firstResponseAt: new Date(),
              firstResponseTimeSeconds: diffSeconds,
              ...(isTicket.claimedBy ? { claimedBy: isTicket.claimedBy } : {})
            },
            $setOnInsert: {
              ticketNumber: isTicket.number || 0,
              ticketType: isTicket.ticketType || isTicket.applyType || "الدعم الفني",
              userId: isTicket.userId,
              createdAt: new Date(createdAt),
            }
          },
          { upsert: true }
        ).catch(err => {
          if (err?.code !== 11000) throw err;
        });
      } catch (err) {
        console.error("[TicketStats] Error recording first response:", err);
      }
    }

    const embedsMapped = message.embeds ? message.embeds.map(emb => ({
      title: emb.title || null,
      description: emb.description || null,
      url: emb.url || null,
      color: emb.color || null,
      timestamp: emb.timestamp || null,
      fields: emb.fields ? emb.fields.map(f => ({ name: f.name, value: f.value, inline: f.inline })) : [],
      thumbnail: emb.thumbnail ? { url: emb.thumbnail.url } : null,
      image: emb.image ? { url: emb.image.url } : null,
      author: emb.author ? { name: emb.author.name, iconUrl: emb.author.iconURL } : null,
      footer: emb.footer ? { text: emb.footer.text, iconUrl: emb.footer.iconURL } : null
    })) : [];

    const componentsMapped = message.components ? message.components.map(comp => {
      const row = comp.toJSON ? comp.toJSON() : comp;
      return {
        type: row.type,
        components: row.components ? row.components.map(c => ({
          type: c.type,
          style: c.style,
          label: c.label || null,
          emoji: c.emoji ? { name: c.emoji.name, id: c.emoji.id, animated: c.emoji.animated } : null,
          customId: c.customId || null,
          url: c.url || null,
          disabled: c.disabled || false,
          placeholder: c.placeholder || null,
          options: c.options ? c.options.map(opt => ({
            label: opt.label,
            value: opt.value,
            description: opt.description || null,
            emoji: opt.emoji ? { name: opt.emoji.name, id: opt.emoji.id } : null,
            default: opt.default || false
          })) : []
        })) : []
      };
    }) : [];

    await TicketMessage.create({
      channelId: channel.id,
      messageId: message.id,
      author: {
        username: author.username,
        avatar: author.displayAvatarURL({ extension: 'png', size: 128 }),
        id: author.id
      },
      content: message.content,
      timestamp: message.createdAt,
      attachments: message.attachments ? message.attachments.map(att => ({
        url: att.url,
        name: att.name,
        contentType: att.contentType
      })) : [],
      embeds: embedsMapped,
      components: componentsMapped
    });
  } catch (err) {
    if (err.code !== 11000) {
      console.error("[TranscriptUtil] Error recording ticket message:", err);
    }
  }
}

async function generateTranscriptData(channel, limit = 500) {
  try {
    const dbMessages = await TicketMessage.find({ channelId: channel.id }).sort({ timestamp: 1 }).lean();

    if (dbMessages && dbMessages.length > 0) {
      return dbMessages.map(msg => ({
        author: msg.author,
        content: msg.content,
        timestamp: msg.timestamp instanceof Date ? msg.timestamp.toISOString() : new Date(msg.timestamp).toISOString(),
        attachments: msg.attachments || [],
        embeds: msg.embeds || [],
        components: msg.components || []
      }));
    }

    const messages = await channel.messages.fetch({ limit: Math.min(limit, 100) });
    let allMessages = Array.from(messages.values());

    while (allMessages.length < limit && messages.size === 100) {
      const lastId = allMessages[allMessages.length - 1].id;
      const moreMessages = await channel.messages.fetch({ limit: 100, before: lastId });
      if (moreMessages.size === 0) break;
      allMessages = allMessages.concat(Array.from(moreMessages.values()));
    }

    allMessages.reverse();

    return allMessages.map(msg => {
      const embedsMapped = msg.embeds ? msg.embeds.map(emb => ({
        title: emb.title || null,
        description: emb.description || null,
        url: emb.url || null,
        color: emb.color || null,
        timestamp: emb.timestamp || null,
        fields: emb.fields ? emb.fields.map(f => ({ name: f.name, value: f.value, inline: f.inline })) : [],
        thumbnail: emb.thumbnail ? { url: emb.thumbnail.url } : null,
        image: emb.image ? { url: emb.image.url } : null,
        author: emb.author ? { name: emb.author.name, iconUrl: emb.author.iconURL } : null,
        footer: emb.footer ? { text: emb.footer.text, iconUrl: emb.footer.iconURL } : null
      })) : [];

      const componentsMapped = msg.components ? msg.components.map(comp => {
        const row = comp.toJSON ? comp.toJSON() : comp;
        return {
          type: row.type,
          components: row.components ? row.components.map(c => ({
            type: c.type,
            style: c.style,
            label: c.label || null,
            emoji: c.emoji ? { name: c.emoji.name, id: c.emoji.id, animated: c.emoji.animated } : null,
            customId: c.customId || null,
            url: c.url || null,
            disabled: c.disabled || false,
            placeholder: c.placeholder || null,
            options: c.options ? c.options.map(opt => ({
              label: opt.label,
              value: opt.value,
              description: opt.description || null,
              emoji: opt.emoji ? { name: opt.emoji.name, id: opt.emoji.id } : null,
              default: opt.default || false
            })) : []
          })) : []
        };
      }) : [];

      return {
        author: {
          username: msg.author.username,
          avatar: msg.author.displayAvatarURL({ extension: 'png', size: 128 }),
          id: msg.author.id
        },
        content: msg.content,
        timestamp: msg.createdAt.toISOString(),
        attachments: msg.attachments.map(att => ({
          url: att.url,
          name: att.name,
          contentType: att.contentType
        })),
        embeds: embedsMapped,
        components: componentsMapped
      };
    });
  } catch (error) {
    if (error.code === 10003) {
      console.warn(`[TranscriptUtil] Channel is unknown or deleted (10003) for ${channel?.id || "unknown channel"}.`);
    } else {
      console.error("[TranscriptUtil] Error generating transcript data:", error);
    }
    return [];
  }
}

module.exports = { recordTicketMessage, generateTranscriptData };