const { MessageFlags } = require('discord.js');
const LogsConfig = require('../../models/guild/LogsConfig');

const channelQueues = new Map();
const recentLogs = new Map();
const DUPLICATE_WINDOW_MS = 10000;

function formatLogDate(date = new Date()) {
    const time = date instanceof Date ? date.getTime() : (typeof date === 'number' ? date : new Date(date).getTime());
    const unix = Math.floor((isNaN(time) ? Date.now() : time) / 1000);
    return `<t:${unix}:F>`;
}

function enqueue(channelId, task) {
    const previous = channelQueues.get(channelId) || Promise.resolve();
    const current = previous
        .catch(() => {})
        .then(task)
        .finally(() => {
            if (channelQueues.get(channelId) === current) channelQueues.delete(channelId);
        });
    channelQueues.set(channelId, current);
    return current;
}

function isDuplicate(channelId, eventName, data) {
    const fingerprint = JSON.stringify({
        title: data.title || '',
        description: data.description || '',
        fields: data.fields || []
    });
    const key = `${channelId}:${fingerprint}`;
    const now = Date.now();
    const previous = recentLogs.get(key);
    recentLogs.set(key, now);
    if (recentLogs.size > 500) {
        for (const [storedKey, timestamp] of recentLogs) {
            if (now - timestamp > DUPLICATE_WINDOW_MS) recentLogs.delete(storedKey);
        }
    }
    return previous && now - previous < DUPLICATE_WINDOW_MS;
}

function buildPayload(data) {
    if (data.rawComponents) {
        const payload = {
            flags: MessageFlags.IsComponentsV2,
            components: data.rawComponents,
            allowedMentions: { parse: [], users: [], roles: [], repliedUser: false },
            allowed_mentions: { parse: [], users: [], roles: [], replied_user: false }
        };
        if (data.files) payload.files = data.files;
        return payload;
    }

    const components = [];
    let mainContent = '';
    if (data.title) mainContent += data.title.startsWith('#') ? data.title : `## ${data.title}`;
    if (data.description) mainContent += (mainContent ? '\n' : '') + data.description;

    if (data.thumbnail) {
        components.push({
            type: 9,
            accessory: {
                type: 11,
                description: 'User Avatar',
                media: { url: data.thumbnail }
            },
            components: [{ type: 10, content: mainContent || '## Event Log' }]
        });
    } else if (mainContent) {
        components.push({ type: 10, content: mainContent });
    }

    if (Array.isArray(data.fields)) {
        for (const field of data.fields) {
            if (!field || !field.name) continue;
            components.push({ type: 14, spacing: 1, divider: true });
            const fieldTitle = field.name.startsWith('#') ? field.name : `### ${field.name}`;
            components.push({ type: 10, content: `${fieldTitle}\n${field.value || ''}` });
        }
    }

    if (data.footer) {
        components.push({ type: 14, spacing: 1, divider: true });
        let footerText = typeof data.footer === 'string' ? data.footer : (data.footer.text || '');
        if (!footerText.includes('<t:')) {
            const unixTime = Math.floor(Date.now() / 1000);
            footerText = footerText.includes('•')
                ? `${footerText.split('•')[0].trim()} • <t:${unixTime}:F>`
                : `${footerText} • <t:${unixTime}:F>`;
        }
        if (!footerText.startsWith('*') && !footerText.endsWith('*')) footerText = `*${footerText}*`;
        components.push({ type: 10, content: footerText });
    }

    let remainingBudget = 3850;
    for (const comp of components) {
        if (comp.type === 10 && typeof comp.content === 'string') {
            if (comp.content.length > remainingBudget) {
                comp.content = remainingBudget > 20 ? comp.content.slice(0, remainingBudget - 3) + '...' : '...';
            }
            remainingBudget = Math.max(0, remainingBudget - comp.content.length);
        } else if (comp.type === 9 && Array.isArray(comp.components)) {
            for (const sub of comp.components) {
                if (sub.type === 10 && typeof sub.content === 'string') {
                    if (sub.content.length > remainingBudget) {
                        sub.content = remainingBudget > 20 ? sub.content.slice(0, remainingBudget - 3) + '...' : '...';
                    }
                    remainingBudget = Math.max(0, remainingBudget - sub.content.length);
                }
            }
        }
    }

    const payload = {
        flags: MessageFlags.IsComponentsV2,
        components: [{ type: 17, components }],
        allowedMentions: { parse: [], users: [], roles: [], repliedUser: false },
        allowed_mentions: { parse: [], users: [], roles: [], replied_user: false }
    };
    if (Array.isArray(data.files) && data.files.length) payload.files = data.files;
    return payload;
}

async function sendLog(client, guildId, eventName, data = {}) {
    try {
        const config = await LogsConfig.findOne({ guildId }).lean();
        const eventConfig = config?.events?.[eventName] || (config?.events instanceof Map ? config.events.get(eventName) : null);
        if (!eventConfig?.enabled || !eventConfig.channelId) return;

        const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
        if (!guild) return;
        const channel = guild.channels.cache.get(eventConfig.channelId) || await guild.channels.fetch(eventConfig.channelId).catch(() => null);
        if (!channel || !channel.isTextBased()) return;
        if (isDuplicate(channel.id, eventName, data)) return;

        return enqueue(channel.id, async () => {
            await channel.send(buildPayload(data));
        }).catch(error => {
            console.error(`[DISCORD LOGGER] Failed to send ${eventName}: ${error.message || error}`);
        });
    } catch (error) {
        console.error(`[DISCORD LOGGER] Failed to prepare ${eventName} for ${guildId}: ${error.message || error}`);
    }
}

module.exports = { sendLog, formatLogDate };
