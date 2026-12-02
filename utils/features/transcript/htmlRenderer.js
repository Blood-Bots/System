const { t, getBotLang } = require('../../core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const { parseDiscordMarkdown } = require('../markdownParser');

function renderTranscriptHtml(channelName, messages) {
    const formattedMessages = Array.isArray(messages) ? messages : [];

    const messagesHtml = formattedMessages.map(msg => {
        const authorObj = (typeof msg.author === 'object' && msg.author !== null) ? msg.author : {};
        const authorName = authorObj.username || authorObj.name || msg.authorName || msg.authorTag || (typeof msg.author === 'string' ? msg.author : null) || 'Unknown';
        const authorAvatar = authorObj.avatar || msg.authorAvatar || msg.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png';

        const contentHtml = msg.content ? parseDiscordMarkdown(msg.content) : '';

        let attachmentsHtml = '';
        if (msg.attachments && Array.isArray(msg.attachments) && msg.attachments.length > 0) {
            attachmentsHtml = `<div class="attachments-container">` + msg.attachments.map(att => {
                const url = att.url || '#';
                const name = att.name || 'File attachment';
                const isImg = (att.contentType && att.contentType.startsWith('image/')) || /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(url) || /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(name);

                if (isImg) {
                    return `<div class="attachment-item"><a href="${url}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="${name}" class="attachment-image" loading="lazy" /></a></div>`;
                }
                return `<div class="attachment-item"><a href="${url}" target="_blank" rel="noopener noreferrer" class="attachment-file"><span class="file-icon">📎</span> <span class="file-name">${name}</span></a></div>`;
            }).join('') + `</div>`;
        }

        let embedsHtml = '';
        if (msg.embeds && Array.isArray(msg.embeds) && msg.embeds.length > 0) {
            embedsHtml = `<div class="embeds-container">` + msg.embeds.map(emb => {
                let borderHex = '#202225';
                if (emb.color) {
                    borderHex = '#' + (typeof emb.color === 'number' ? emb.color.toString(16).padStart(6, '0') : String(emb.color).replace('#', ''));
                }

                let authorHtml = '';
                if (emb.author && (emb.author.name || emb.author.iconUrl)) {
                    authorHtml = `<div class="embed-author">` +
                        (emb.author.iconUrl ? `<img src="${emb.author.iconUrl}" class="embed-author-icon" />` : '') +
                        `<span class="embed-author-name">${emb.author.name || ''}</span>` +
                        `</div>`;
                }

                let titleHtml = '';
                if (emb.title) {
                    titleHtml = `<div class="embed-title">${emb.url ? `<a href="${emb.url}" target="_blank" rel="noopener noreferrer">${emb.title}</a>` : emb.title}</div>`;
                }

                let descHtml = '';
                if (emb.description) {
                    descHtml = `<div class="embed-description">${parseDiscordMarkdown(emb.description)}</div>`;
                }

                let fieldsHtml = '';
                if (emb.fields && Array.isArray(emb.fields) && emb.fields.length > 0) {
                    fieldsHtml = `<div class="embed-fields">` + emb.fields.map(f => `
                        <div class="embed-field ${f.inline ? 'inline' : ''}">
                            <div class="embed-field-name">${f.name}</div>
                            <div class="embed-field-value">${parseDiscordMarkdown(f.value)}</div>
                        </div>
                    `).join('') + `</div>`;
                }

                let imageHtml = '';
                if (emb.image && emb.image.url) {
                    imageHtml = `<div class="embed-image-container"><a href="${emb.image.url}" target="_blank" rel="noopener noreferrer"><img src="${emb.image.url}" class="embed-image" loading="lazy" /></a></div>`;
                }

                let thumbnailHtml = '';
                if (emb.thumbnail && emb.thumbnail.url) {
                    thumbnailHtml = `<img src="${emb.thumbnail.url}" class="embed-thumbnail" loading="lazy" />`;
                }

                let footerHtml = '';
                if (emb.footer && (emb.footer.text || emb.footer.iconUrl)) {
                    footerHtml = `<div class="embed-footer">` +
                        (emb.footer.iconUrl ? `<img src="${emb.footer.iconUrl}" class="embed-footer-icon" />` : '') +
                        `<span class="embed-footer-text">${emb.footer.text || ''}</span>` +
                        `</div>`;
                }

                return `
                    <div class="embed" style="border-left-color: ${borderHex};">
                        <div class="embed-inner">
                            <div class="embed-content">
                                ${authorHtml}
                                ${titleHtml}
                                ${descHtml}
                                ${fieldsHtml}
                                ${imageHtml}
                                ${footerHtml}
                            </div>
                            ${thumbnailHtml}
                        </div>
                    </div>
                `;
            }).join('') + `</div>`;
        }

        const dateObj = msg.timestamp ? new Date(msg.timestamp) : new Date();
        const formattedTime = isNaN(dateObj.getTime()) ? '' : dateObj.toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' });

        return `
            <div class="message">
                <img class="avatar" src="${authorAvatar}" alt="avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                <div class="message-body">
                    <div class="header">
                        <span class="username">${authorName}</span>
                        <span class="timestamp">${formattedTime}</span>
                    </div>
                    ${contentHtml ? `<div class="content">${contentHtml}</div>` : ''}
                    ${attachmentsHtml}
                    ${embedsHtml}
                </div>
            </div>
        `;
    }).join('');

    return `
    <!DOCTYPE html>
    <html lang="ar" dir="auto">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Transcript - ${channelName}</title>
        <style>
            * { box-sizing: border-box; }
            body {
                font-family: 'Segoe UI', 'Whitney', 'Helvetica Neue', Helvetica, Arial, sans-serif;
                background-color: #313338;
                color: #dbdee1;
                margin: 0;
                padding: 24px;
                font-size: 15px;
                line-height: 1.375;
            }
            .transcript-header {
                padding-bottom: 16px;
                margin-bottom: 24px;
                border-bottom: 1px solid #3f4147;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 12px;
            }
            .transcript-header h1 {
                margin: 0;
                font-size: 20px;
                color: #f2f3f5;
                font-weight: 700;
            }
            .transcript-actions {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            .btn-transcript-action {
                background: rgba(255, 255, 255, 0.08);
                color: #f2f3f5;
                border: 1px solid rgba(255, 255, 255, 0.16);
                border-radius: 8px;
                padding: 7px 14px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                transition: all 0.2s ease;
                font-family: inherit;
                text-decoration: none;
            }
            .btn-transcript-action:hover {
                background: rgba(255, 255, 255, 0.18);
                border-color: rgba(255, 255, 255, 0.35);
                transform: translateY(-1px);
            }
            @media print {
                .transcript-actions, .btn-transcript-action {
                    display: none !important;
                }
                body {
                    background: #fff !important;
                    color: #000 !important;
                    padding: 10px !important;
                }
                .message, .content, .author, .timestamp, .username {
                    color: #000 !important;
                }
                .transcript-header {
                    border-bottom: 2px solid #ccc !important;
                }
                .transcript-header h1 {
                    color: #000 !important;
                }
                .embed {
                    border: 1px solid #ddd !important;
                    background: #f9f9f9 !important;
                }
                .embed-description, .embed-field-value {
                    color: #222 !important;
                }
            }
            .messages {
                display: flex;
                flex-direction: column;
                gap: 16px;
            }
            .message {
                display: flex;
                gap: 16px;
                padding: 4px 8px;
                border-radius: 4px;
            }
            .message:hover {
                background-color: #2e3035;
            }
            .avatar {
                width: 40px;
                height: 40px;
                border-radius: 50%;
                object-fit: cover;
                flex-shrink: 0;
                background-color: #1e1f22;
            }
            .message-body {
                flex-grow: 1;
                overflow: hidden;
            }
            .header {
                display: flex;
                align-items: baseline;
                gap: 8px;
                margin-bottom: 4px;
            }
            .username {
                font-weight: 600;
                color: #f2f3f5;
                font-size: 16px;
            }
            .timestamp {
                font-size: 12px;
                color: #949ba4;
            }
            .content {
                color: #dbdee1;
                word-break: break-word;
            }
            .discord-emoji {
                display: inline-block;
                vertical-align: middle;
                height: 1.375rem;
                width: auto;
                margin: 0 1px;
            }
            .discord-mention {
                background-color: rgba(88, 101, 242, 0.3);
                color: #c9cdfb;
                padding: 0 2px;
                border-radius: 3px;
                font-weight: 500;
            }
            .discord-subtext {
                font-size: 12px;
                color: #949ba4;
                display: block;
                margin-top: 2px;
            }
            .discord-blockquote {
                border-left: 4px solid #4e5058;
                padding-left: 12px;
                margin: 4px 0;
                color: #b5bac1;
            }
            .discord-inline-code {
                background-color: #2b2d31;
                padding: 2px 4px;
                border-radius: 3px;
                font-family: 'Consolas', 'Courier New', monospace;
                font-size: 13px;
            }
            .discord-codeblock {
                background-color: #2b2d31;
                padding: 10px;
                border-radius: 5px;
                border: 1px solid #1e1f22;
                font-family: 'Consolas', 'Courier New', monospace;
                overflow-x: auto;
                margin: 6px 0;
            }
            .discord-spoiler {
                background-color: #2b2d31;
                color: transparent;
                padding: 0 4px;
                border-radius: 3px;
                cursor: pointer;
                user-select: none;
            }
            .discord-spoiler.revealed {
                background-color: rgba(255, 255, 255, 0.1);
                color: inherit;
            }
            .discord-h1 { font-size: 20px; color: #fff; margin: 8px 0 4px 0; }
            .discord-h2 { font-size: 18px; color: #fff; margin: 6px 0 4px 0; }
            .discord-h3 { font-size: 16px; color: #fff; margin: 4px 0 2px 0; }

            .attachments-container {
                margin-top: 8px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .attachment-image {
                max-width: 400px;
                max-height: 350px;
                border-radius: 8px;
                display: block;
                object-fit: contain;
                background-color: #2b2d31;
            }
            .attachment-file {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                background-color: #2b2d31;
                padding: 10px 14px;
                border-radius: 8px;
                color: #00a8fc;
                text-decoration: none;
                font-weight: 500;
                border: 1px solid #1e1f22;
                max-width: fit-content;
            }
            .attachment-file:hover {
                text-decoration: underline;
                background-color: #232428;
            }

            .embeds-container {
                margin-top: 8px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .embed {
                background-color: #2b2d31;
                border-left: 4px solid #202225;
                border-radius: 4px;
                max-width: 520px;
                padding: 12px 16px;
            }
            .embed-inner {
                display: flex;
                gap: 16px;
                justify-content: space-between;
            }
            .embed-content { flex-grow: 1; }
            .embed-author {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-bottom: 6px;
            }
            .embed-author-icon {
                width: 20px;
                height: 20px;
                border-radius: 50%;
            }
            .embed-author-name {
                font-size: 13px;
                font-weight: 600;
                color: #fff;
            }
            .embed-title {
                font-size: 16px;
                font-weight: 600;
                color: #fff;
                margin-bottom: 6px;
            }
            .embed-title a { color: #00a8fc; text-decoration: none; }
            .embed-title a:hover { text-decoration: underline; }
            .embed-description {
                font-size: 14px;
                color: #dbdee1;
                margin-bottom: 8px;
            }
            .embed-fields {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
                gap: 8px;
                margin-bottom: 8px;
            }
            .embed-field.inline { grid-column: span 1; }
            .embed-field-name {
                font-size: 13px;
                font-weight: 600;
                color: #949ba4;
                margin-bottom: 2px;
            }
            .embed-field-value {
                font-size: 14px;
                color: #dbdee1;
            }
            .embed-image-container { margin-top: 8px; }
            .embed-image {
                max-width: 100%;
                max-height: 300px;
                border-radius: 4px;
            }
            .embed-thumbnail {
                width: 80px;
                height: 80px;
                border-radius: 4px;
                object-fit: cover;
                flex-shrink: 0;
            }
            .embed-footer {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-top: 8px;
                font-size: 12px;
                color: #949ba4;
            }
            .embed-footer-icon {
                width: 18px;
                height: 18px;
                border-radius: 50%;
            }
        </style>
    </head>
    <body>
        <div class="transcript-header">
            <h1>${t('ui_utils.tr_heading', getBotLang(_cpI18n), { channelName })}</h1>
            <div class="transcript-actions">
                <button type="button" onclick="downloadTranscriptHtml()" class="btn-transcript-action">
                    <span>📥</span> ${t('ui_utils.tr_download', getBotLang(_cpI18n))}
                </button>
                <button type="button" onclick="window.print()" class="btn-transcript-action">
                    <span>🖨️</span> ${t('ui_utils.tr_print', getBotLang(_cpI18n))}
                </button>
            </div>
        </div>
        <div class="messages">
            ${messagesHtml}
        </div>
        <script>
            function downloadTranscriptHtml() {
                const clone = document.documentElement.cloneNode(true);
                const actions = clone.querySelector('.transcript-actions');
                if (actions) actions.remove();
                const blob = new Blob(['<!DOCTYPE html>\n' + clone.outerHTML], { type: 'text/html;charset=utf-8' });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = '${channelName}-transcript.html';
                link.click();
            }
        </script>
    </body>
    </html>
    `;
}

module.exports = { renderTranscriptHtml };

