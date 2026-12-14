const { createCanvas, loadImage } = require('canvas');
const emojis = require('../../data/emojis');

const SVG_ICONS = {
  tv_rename: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" fill="#94a3b8" stroke="none"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" fill="#0f172a" stroke="#0f172a"/></svg>`,
  tv_limit: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="9" cy="7" r="4" fill="#94a3b8"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" fill="#0f172a"/><circle cx="17" cy="8" r="3" fill="#64748b"/><path d="M18 15a4 4 0 0 1 4 4v2h-4" fill="#334155"/></svg>`,
  tv_lock: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/><rect x="4" y="11" width="16" height="10" rx="3" fill="#94a3b8"/><circle cx="12" cy="16" r="1.5" fill="#0f172a"/></svg>`,
  tv_unlock: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7 11V7a5 5 0 0 1 9.9-1" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/><rect x="4" y="11" width="16" height="10" rx="3" fill="#94a3b8"/><circle cx="12" cy="16" r="1.5" fill="#0f172a"/></svg>`,
  tv_trust: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z" fill="#94a3b8"/><circle cx="12" cy="11" r="2" fill="#0f172a"/><path d="M12 13v3" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/></svg>`,
  tv_invite: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M22 2L11 13" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/><path d="M22 2L15 22l-4-9-9-4 20-7z" fill="#0f172a"/></svg>`,
  tv_delete: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
  tv_claim: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M2 18h20v2H2v-2zm1-11l5 4 4-6 4 6 5-4-2 9H5L3 7z" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  tv_block: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9" fill="#94a3b8"/><path d="M5.6 5.6l12.8 12.8"/></svg>`,
  tv_unblock: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="#94a3b8"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>`,
  tv_kick: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="4" fill="#94a3b8"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" fill="#94a3b8"/><path d="M16 11l5-3m0 0l-2 5m2-5h-5"/></svg>`,
  tv_text: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="#94a3b8"/><path d="M8 9h8M8 13h5"/></svg>`,
  tv_region: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="#94a3b8"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
  tv_transfer: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17h16l-4-4M20 7H4l4 4"/></svg>`,
  svg_ticketOpen: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="3" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/><path d="M3 7l9 6 9-6" stroke="#0f172a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  svg_ticketClose: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/><rect x="4" y="11" width="16" height="10" rx="3" fill="#94a3b8"/><circle cx="12" cy="16" r="1.5" fill="#0f172a"/></svg>`,
  svg_ticketRename: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="5" fill="#94a3b8"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" fill="#0f172a" stroke="#0f172a" stroke-width="1.5"/></svg>`,
  svg_ticketAdd: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#94a3b8"/><path d="M12 8v8M8 12h8" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  svg_ticketClaim: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10V6a2 2 0 0 0-4 0v8l-1.5-1.5a2 2 0 0 0-2.8 2.8l4.8 5.2A4 4 0 0 0 9.4 22H16a4 4 0 0 0 4-4v-7a2 2 0 0 0-2 0z" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  svg_ticketUnclaim: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/><path d="M21 21v-5h-5"/></svg>`,
  svg_pin: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 17v5" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/><path d="M9 4h6l1 6 3 3v2H5v-2l3-3 1-6z" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  svg_star: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  svg_user: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/><path d="M4 21v-1a6 6 0 0 1 16 0v1" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  svg_age: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="16" rx="3" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/><path d="M3 10h18M8 3v4M16 3v4" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/></svg>`,
  svg_country2: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="1.8"><circle cx="12" cy="12" r="9" fill="#94a3b8"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
  svg_experience: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="3" y="7" width="18" height="13" rx="3" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="#0f172a" stroke-width="1.8"/></svg>`,
  svg_reason: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.2-2.3 3.7" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17" r="1" fill="#0f172a"/></svg>`,
  svg_link: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7.5.5l2.5-2.5a5 5 0 0 0-7-7L11.5 5.5"/><path d="M14 11a5 5 0 0 0-7.5-.5L4 13a5 5 0 0 0 7 7l1.5-1.5"/></svg>`,
  svg_inbox: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M4 13h4l2 3h4l2-3h4v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6z" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/><path d="M12 3v9m0 0l-3-3m3 3l3-3" stroke="#0f172a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  svg_server: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="7" rx="2" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/><rect x="3" y="13" width="18" height="7" rx="2" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/><circle cx="7" cy="7.5" r="1" fill="#0f172a"/><circle cx="7" cy="16.5" r="1" fill="#0f172a"/></svg>`,
  svg_topRank: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 2l9 10-9 10-9-10 9-10z" fill="#94a3b8" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/></svg>`,
  svg_userRank: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 5l7 7-7 7-7-7 7-7z" fill="#94a3b8" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/></svg>`,
  svg_previous: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#94a3b8"/><path d="M14 8l-4 4 4 4" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  svg_next: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#94a3b8"/><path d="M10 8l4 4-4 4" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

async function svgToBase64Png(svg) {
  const sizedSvg = svg.replace('<svg ', '<svg width="128" height="128" ');
  const canvas = createCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  const img = await loadImage('data:image/svg+xml;base64,' + Buffer.from(sizedSvg).toString('base64'));
  ctx.drawImage(img, 8, 8, 112, 112);
  return 'data:image/png;base64,' + canvas.toBuffer('image/png').toString('base64');
}

function extractEmojiName(val) {
  if (typeof val !== 'string') return null;
  const m = val.match(/^<a?:([^:]+):\d+>$/);
  return m ? m[1] : null;
}

async function syncApplicationEmojis(client) {
  if (!client?.user?.id || !client.token) return;
  try {
    const res = await fetch(`https://discord.com/api/v10/applications/${client.user.id}/emojis`, {
      headers: { Authorization: `Bot ${client.token}` },
    });
    const data = await res.json();
    const existingMap = new Map();
    for (const item of data.items || []) {
      existingMap.set(item.name, `<${item.animated ? 'a' : ''}:${item.name}:${item.id}>`);
    }

    async function ensureAndReplace(obj) {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === 'object') {
          await ensureAndReplace(v);
        } else if (typeof v === 'string') {
          const name = extractEmojiName(v);
          if (!name) continue;
          if (existingMap.has(name)) {
            obj[k] = existingMap.get(name);
          } else if (SVG_ICONS[name]) {
            const image = await svgToBase64Png(SVG_ICONS[name]);
            const upRes = await fetch(`https://discord.com/api/v10/applications/${client.user.id}/emojis`, {
              method: 'POST',
              headers: {
                Authorization: `Bot ${client.token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ name, image }),
            });
            const up = await upRes.json();
            if (up.id) {
              const formatted = `<:${up.name}:${up.id}>`;
              existingMap.set(name, formatted);
              obj[k] = formatted;
            }
          }
        }
      }
    }

    await ensureAndReplace(emojis);
  } catch (err) {
    console.error('[EmojiSync] Error syncing application emojis:', err.message);
  }
}

module.exports = { syncApplicationEmojis };

