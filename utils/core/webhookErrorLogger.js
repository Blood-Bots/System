const https = require('https');
const http = require('http');

const recentErrors = new Map();
const COOLDOWN_MS = 10000;

function getWebhookUrl() {
  return process.env.ERROR_WEBHOOK_URL || process.env.ERROR_WEBHOOK || '';
}

function normalizeError(error) {
  if (error instanceof Error) return { message: error.message || error.name, stack: error.stack || '' };
  if (error && typeof error === 'object') {
    const message = error.message || error.rawError?.message || JSON.stringify(error);
    return { message: String(message), stack: error.stack || '' };
  }
  return { message: String(error), stack: '' };
}

function sendWebhookRequest(url, payload) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const request = transport.request({
      hostname: parsed.hostname,
      path: `${parsed.pathname}${parsed.search}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
      timeout: 8000
    }, response => {
      response.resume();
      response.statusCode >= 200 && response.statusCode < 300 ? resolve() : reject(new Error(`Webhook HTTP ${response.statusCode}`));
    });
    request.on('error', reject);
    request.on('timeout', () => request.destroy(new Error('Webhook timeout')));
    request.write(payload);
    request.end();
  });
}

async function sendErrorToWebhook(type, error, context = '') {
  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) return;
  const normalized = normalizeError(error);
  const key = `${type}:${normalized.message.slice(0, 160)}`;
  const now = Date.now();
  if (now - (recentErrors.get(key) || 0) < COOLDOWN_MS) return;
  recentErrors.set(key, now);
  if (recentErrors.size > 200) {
    for (const [item, timestamp] of recentErrors) {
      if (now - timestamp > COOLDOWN_MS * 2) recentErrors.delete(item);
    }
  }

  const labels = {
    uncaughtException: ['💀', 'Uncaught Exception', 0xff0000],
    unhandledRejection: ['🔴', 'Unhandled Rejection', 0xff4500],
    warning: ['🟠', 'Warning', 0xff8c00],
    custom: ['🔵', 'Application Error', 0x5865f2]
  };
  const [icon, label, color] = labels[type] || labels.custom;
  const timestamp = new Date().toISOString();
  const stack = normalized.stack ? normalized.stack.slice(0, 1800) : 'No stack trace';
  const fields = [
    { name: '📋 Error', value: `\`\`\`\n${normalized.message.slice(0, 1000)}\n\`\`\`` },
    { name: '📍 Stack Trace', value: `\`\`\`js\n${stack}\n\`\`\`` }
  ];
  if (context) fields.push({ name: '📝 Context', value: `\`\`\`\n${String(context).slice(0, 800)}\n\`\`\`` });
  const payload = JSON.stringify({
    username: '🩸 Error Logger',
    embeds: [{ title: `${icon} ${label}`, color, fields, footer: { text: `${process.env.SERVER_NAME_EN || "Blood"} System • ${timestamp}` }, timestamp }]
  });
  await sendWebhookRequest(webhookUrl, payload).catch(() => null);
}

module.exports = { sendErrorToWebhook };
