function parseDiscordMarkdown(text, inlineOnly = false) {
    if (!text || typeof text !== 'string') return "";

    let html = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    html = html.replace(/&lt;(a?):([a-zA-Z0-9_]+):(\d+)&gt;/g, (match, animated, name, id) => {
        const ext = animated ? 'gif' : 'png';
        return `<img src="https://cdn.discordapp.com/emojis/${id}.${ext}" class="discord-emoji" alt=":${name}:" title="${name}">`;
    });

    html = html.replace(/&lt;@!?(\d+)&gt;/g, '<span class="discord-mention">@user</span>');
    html = html.replace(/&lt;#(\d+)&gt;/g, '<span class="discord-mention">#channel</span>');
    html = html.replace(/&lt;@(?:&amp;|&)(\d+)&gt;/g, '<span class="discord-mention">@role</span>');

    if (!inlineOnly) {
        html = html.replace(/```(\w+)?\n?([\s\S]*?)```/g, (match, lang, code) => {
            return `<pre class="discord-codeblock"><code class="${lang || ''}">${code}</code></pre>`;
        });

        html = html.replace(/^### (.*)$/gm, "<h3 class=\"discord-h3\">$1</h3>");
        html = html.replace(/^## (.*)$/gm, "<h2 class=\"discord-h2\">$1</h2>");
        html = html.replace(/^# (.*)$/gm, "<h1 class=\"discord-h1\">$1</h1>");

        html = html.replace(/^-# (.*)$/gm, "<small class=\"discord-subtext\">$1</small>");

        html = html.replace(/^&gt; (.*)$/gm, "<blockquote class=\"discord-blockquote\">$1</blockquote>");
    } else {
        html = html.replace(/^&gt; /gm, "");
        html = html.replace(/^-# /gm, "");
        html = html.replace(/^#+ /gm, "");
        html = html.replace(/```[\s\S]*?```/g, "[code block]");
    }

    html = html.replace(/\|\|(.*?)\|\|/g, '<span class="discord-spoiler" onclick="this.classList.toggle(\'revealed\')">$1</span>');

    html = html.replace(/`([^`]+)`/g, "<code class=\"discord-inline-code\">$1</code>");

    const tokens = [];
    html = html.replace(/<[^>]+>/g, (tag) => {
        tokens.push(tag);
        return `%%%TAG${tokens.length - 1}%%%`;
    });

    html = html.replace(/\*\*\*(.*?)\*\*\*/g, "<strong><em>$1</em></strong>");
    html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/__(.*?)__/g, "<u>$1</u>");
    html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
    html = html.replace(/(^|\s)_(.*?)_(\s|$)/g, "$1<em>$2</em>$3");
    html = html.replace(/~~(.*?)~~/g, "<del>$1</del>");

    html = html.replace(/%%%TAG(\d+)%%%/g, (match, id) => tokens[parseInt(id, 10)]);

    if (inlineOnly) {
        html = html.split(/\n/)[0];
    } else {
        html = html.replace(/\n/g, "<br>");
    }

    return html;
}

module.exports = { parseDiscordMarkdown };
