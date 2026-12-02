const AI_T = (typeof window !== "undefined" && window.__AI_I18N__) || {};
document.addEventListener('DOMContentLoaded', () => {
    fetchGuildEmojis();
    initPicker();
    document.addEventListener('click', (e) => {
        const picker = document.getElementById('emojiPicker');
        const btn = e.target.closest('.btn-picker-open-neo');
        if (picker && !picker.contains(e.target) && !btn) {
            picker.style.display = 'none';
        }
    });
});
let guildEmojis = [];
let recentEmojis = JSON.parse(localStorage.getItem('recent_emojis') || '[]');
const standardEmojiCategories = {
    smileys: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚", "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🥸", "🤩", "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "☹️", "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓", "🤗", "🤔", "🤭", "🤫", "🤥", "😶", "😐", "😑", "😬", "🙄", "😯", "😦", "😧", "😮", "😲", "🥱", "😴", "🤤", "😪", "😵", "🤐", "🥴", "🤢", "🤮", "🤧", "😷", "🤒", "🤕", "🤑", "🤠", "😈", "👿", "👹", "👺", "🤡", "💩", "👻", "💀", "☠️", "👽", "👾", "🤖", "🎃", "😺", "😸", "😹", "😻", "😼", "😽", "🙀", "😿", "😾"],
    nature: ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐻‍❄️", "🐨", "🐯", "🦁", "🐮", "🐷", "🐽", "🐸", "🐵", "🙈", "🙉", "🙊", "🐒", "🐔", "🐧", "🐦", "🐤", "🐣", "🐥", "🦆", "🦅", "🦉", "🦇", "🐺", "🐗", "🐴", "🦄", "🐝", "🪱", "🐛", "🦋", "🐌", "🐞", "🐜", "🦟", "🦗", "🕷️", "🕸️", "🦂", "🐢", "🐍", "🦎", "🦖", "🦕", "🐙", "🦑", "🦐", "🦞", "🦀", "🐡", "🐠", "🐟", "🐬", "🐳", "🐋", "🦈", "🐊", "🐅", "🐆", "🦓", "🦍", "🦧", "🐘", "🦛", "🦏", "🐪", "🐫", "🦒", "🦘", "🦬", "🐃", "🐂", "🐄", "🐎", "🐖", "🐏", "🐑", "🦙", "🐐", "🦌", "🐕", "🐩", "🦮", "🐕‍🦺", "🐈", "🐈‍⬛", "🐓", "🦃", "🦚", "🦜", "🦢", "🦩", "🕊️", "🐇", "🦝", "🦨", "🦡", "🦦", "🦥", "🐁", "🐀", "🐿️", "🦔", "🐾", "🐉", "🐲", "🌵", "🎄", "🌲", "🌳", "🌴", "🌱", "🌿", "☘️", "🍀", "🎍", "🪴", "🎋", "🍃", "🍂", "🍁", "🍄", "🐚", "🪨", "🌾", "💐", "🌷", "🌹", "🥀", "🌺", "🌸", "🌼", "🌻", "☀️", "🌝", "🌛", "🌜", "🌚", "🌕", "🌖", "🌗", "🌘", "🌑", "🌒", "🌓", "🌔", "🌙", "🌎", "🌍", "🌏", "🪐", "💫", "⭐️", "🌟", "✨", "⚡️", "☄️", "💥", "🔥", "🌪️", "🌈", "☀️", "🌤️", "⛅️", "🌥️", "☁️", "🌦️", "🌧️", "⛈️", "🌩️", "❄️", "☃️", "⛄️", "🌬️", "💨", "💧", "💦", "☔️", "☂️", "🌊", "🌫️"],
    food: ["🍏", "🍎", "🍐", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🫐", "🍈", "🍒", "🍑", "🥭", "🍍", "🥥", "🥝", "🍅", "🍆", "🥑", "🥦", "🥬", "🥒", "🌶️", "🫑", "🌽", "🥕", "🫒", "🧄", "🧅", "🥔", "🍠", "🥐", "🥯", "🍞", "🥖", "🥨", "🧀", "🥚", "🍳", "🧈", "🥞", "🧇", "🥓", "🥩", "🍗", "🍖", "🦴", "🌭", "🍔", "🍟", "🍕", "🫓", "🥪", "🥙", "🧆", "🌮", "🌯", "🫔", "🥗", "🥘", "🫕", "🥣", "🍝", "🍜", "🍲", "🍛", "🍣", "🍱", "🥟", "🦪", "🍤", "🍙", "🍚", "🍘", "🍥", "🍢", "🍡", "🍧", "🍨", "🍦", "🥧", "🧁", "🍰", "🎂", "🍮", "🍭", "🍬", "🍫", "🍿", "🍩", "🍪", "🌰", "🥜", "🍯", "🥛", "☕️", "🫖", "🍵", "🥤", "🧋", "🧃", "🧉", "🍶", "🍺", "🍻", "🥂", "🍷", "🥃", "🍸", "🍹", "🧉", "🧂"],
    activities: ["⚽️", "🏀", "🏈", "⚾️", "🥎", "🎾", "🏐", "🏉", "🎱", "🏓", "🏸", "🥅", "🏒", "👌", "🏹", "🎣", "🤿", "🥊", "🥋", "⛸️", "🎿", "🛷", " curling", "🎯", "🪀", "🪁", "👾", "🎮", "🕹️", "🎰", "🎲", "🧩", "🧸", "🪅", "🪆", "🃏", "🀄️", "🎴", "🎭", "🖼️", "🎨", "🧵", "🪡", "🧶", "🎸", "🎹", "🎺", "🎻", "🪕", "🥁", "🪘", "🎤", "🎧", "📻", "🎷"],
    travel: ["🚗", "🚕", "🚙", "🚌", "🚎", "🏎️", "🚓", "🚑", "🚒", "🚐", "🛻", "🚚", "🚛", "🚜", "🛵", "🏍️", "🛺", "🚲", "🛴", "🛹", "🚏", "🛤️", "⛽️", "🚨", "🚥", "🚦", "🛑", "🚧", "⚓️", "⛵️", "🚤", "🛳️", "⛴️", " yacht", "🚢", "✈️", "🛫", "🛬", "🛩️", "🛸", "🚁", "🚠", "🚟", "🚡", "🛰️", "🚀", "🛸", "🛎️", "🧳", "⌛️", "⌛️", "⌚️", "⏰", "⏱️", "⏲️", "🕰️", "🌡️", "☀️", "🌤️", "⛅️", "🌥️", "☁️", "🌦️", "🌧️", "⛈️", "🌩️", "❄️", "☃️", "⛄️", "🌬️", "💨", "🌪️", "🌫️", "🌈", "⛱️", "🌊", "🌋", "🌌", "🌠", "🎆", "🎇", "🧨", "✨", "🎈", "🎉", "🎊", "🧧", "🎍", "🎎", "🎏", "🎐", "🎑", "🎒", "🎓", "🎖️", "🎗️", "🎀", "🎁", "🎫", "🎟️"],
    objects: ["⌚️", "📱", "📲", "💻", "⌨️", "🖥️", "🖨️", "🖱️", "🖲️", "🕹️", "🗜️", "💽", "💾", "💿", "📀", "📼", "📷", "📸", "📹", "🎥", "📽️", "🎞️", "📞", "☎️", "📟", "📠", "📺", "📻", "🎙️", "🎚️", "🎛️", "🧭", "⏱️", "⏲️", "⏰", "🕰️", "⏳", "⌛️", "📡", "🔋", "🔌", "💡", "🔦", "🕯️", "🪔", "🧯", "🛢️", "💸", "💵", "💴", "💶", "💷", "🪙", "💰", "💳", "💎", "⚖️", "🪜", "🧰", "🪛", "🔧", "🔨", "⚒️", "🛠️", "⛏️", "🪚", "🔩", "⚙️", "🪤", "🧱", "⛓️", "🧲", "🔫", "💣", "🧨", "🪓", "🔪", "🗡️", "⚔️", "🛡️", "🚬", "⚰️", "🪦", "⚱️", "🏺", "🔮", "📿", "🧿", "💈", "⚗️", "🔭", "🔬", "🕳️", "💊", "💉", "🩸", "🧬", "🦠", "🧫", "🧪", "🌡️", "🧹", "🪠", "🧺", "🧻", "🧼", "🪤", "🪒", "🧽", "🪣", "🧴", "🔑", "🗝️", "🚪", "🪑", "🛋️", "🛏️", "🛌", "🧸", "🪆", "🖼️", "🪞", "🪟", "🛍️", "🛒", "🎁", "🎈", "🎏", "🎀", "🪄", "🪅", "🎊", "🎉", "🎎", "🏮", "🎐", "🧧", "✉️", "📩", "📨", "📧", "💌", "📥", "📤", "📦", "🏷️", "🪧", "📁", "📂", "🗂️", "📅", "📆", "🗒️", "🗓️", "📇", "📈", "📉", "📊", "📋", "📌", "📍", "📎", "🖇️", "📏", "📐", "✂️", "🗃️", "🗄️", "🗑️", "🔒", "🔓", "🔏", "🔐", "🔑", "🗝️", "🔨", "🪓", "⛏️", "⚒️", "🛠️", "🗡️", "⚔️", "🔫", "🪃", "🏹", "🛡️", "🔧", "🪛", "🔩", "⚙️", "🗜️", "⚖️", "🦯", "🔗", "⛓️", "🪝", "🧰", "🧲", "🪜", "⚗️", "🧪", "🧫", "🧬", "🔬", "🔭", "📡", "💉", "🩸", "💊", "🩹", "🩺", "🚪", "🛗", "🪞", "🪟", "🛏️", "🛋️", "🪑", "🚽", "🪠", "🚿", "🛁", "🪤", "🪒", "🧴", "🧷", "🧹", "🧺", "🧻", "🧼", "🪣", "🧽", "🪤", "🧯", "🛒", "🚬", "⚰️", "🪦", "⚱️", "🏺", "💈"],
    symbols: ["💘", "💝", "💖", "💗", "💓", "💞", "💕", "💟", "❣️", "💔", "❤️", "🧡", "💛", "💚", "💙", "💜", "🤎", "🖤", "🤍", "💯", "💢", "💥", "💫", "💦", "💨", "🕳️", "💣", "💬", "👁️‍🗨️", "🗨️", "🗯️", "💭", "💤", "🌐", "♠️", "♥️", "♦️", "♣️", "🃏", "🀄️", "🎴", "🎭", "🖼️", "🎨", "🧵", "🪡", "🧶", "🎸", "🎹", "🎺", "🎻", "🪕", "🥁", "🪘", "🎤", "🎧", "📻", "🎷", "🪗", "🎸", "🎹", "🎺", "🎻", "🥁", "🪘", "🎤", "🎧", "📻", "🎷", "🪗", "🔇", "🔈", "🔉", "🔊", "📢", "📣", "📯", "🔔", "🔕", "🎼", "🎵", "🎶", "💹", "🏧", "🚮", "🚰", "♿️", "🚹", "🚺", "🚻", "🚼", "🚾", "🛂", "🛃", "🛄", "🛅", "⚠️", "🚸", "⛔️", "🚫", "🚳", "🚭", "🚯", "🚱", "🚷", "📵", "🔞", "☢️", "☣️", "⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️", "↕️", "↔️", "↩️", "↪️", "⤴️", "⤵️", "🔃", "🔄", "🔙", "🔚", "🔙", "🔝", "🔜", "🆕", "🆓", "🆙", "🆗", "🆒", "🆕", "🆓", "0️⃣", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟", "🔢", "#️⃣", "*️⃣", "⏏️", "▶️", "⏸️", "⏯️", "⏹️", "⏺️", "⏭️", "⏮️", "⏩", "⏪", "⏫", "⏬", "◀️", "🔼", "🔽", "➡️", "⬅️", "⬆️", "⬇️", "↗️", "↘️", "↙️", "↖️", "↕️", "↔️", "↪️", "↩️", "⤴️", "⤵️", "🔀", "🔁", "🔂", "🔄", "🔃", "🎵", "🎶", "➕", "➖", "➗", "✖️", "♾️", "💲", "💱", "™️", "©️", "®️", "〰️", "➰", "➿", "🔚", "🔙", "🔛", "🔝", "🔜", "✔️", "☑️", "🔘", "⚪️", "⚫️", "🔴", "🔵", "🟤", "🟣", "🟢", "🟡", "🟠", "🟥", "🟦", "🟫", "🟪", "🟩", "🟨", "🟧", "⬛️", "⬜️", "🔈", "🔇", "🔉", "🔊", "🔔", "🔕", "📣", "📢", "💬", "💭", "🗯️", "♠️", "♣️", "♥️", "♦️", "🎴", "🃏", "🀄️", "🔴", "🟠", "🟡", "🟢", "🔵", "🟣", "⬛️", "⬜️", "🟫", "♈️", "♉️", "♊️", "♋️", "♌️", "♍️", "♎️", "♏️", "♐️", "♑️", "♒️", "♓️", "⛎", "🔀", "🔁", "🔂", "▶️", "⏩", "◀️", "⏪", "🔼", "⏫", "🔽", "⏬", "⏸️", "⏹️", "⏺️", "⏏️", "🎦", "🔅", "🔆", "📶", "📳", "📴", "♻️", "🔱", "📛", "🔰", "⭕️", "✅", "☑️", "✔️", "✖️", "❌", "❎", "➕", "➖", "➗", "➰", "➿", "〽️", "✳️", "✴️", "❇️", "‼️", "⁉️", "❓", "❔", "❕", "❗️", "〰️", "©️", "®️", "™️", "#️⃣", "*️⃣", "0️⃣", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"],
    flags: ["🏁", "🚩", "🎌", "🏴", "🏳️", "🏳️‍🌈", "🏳️‍⚧️", "🏴‍☠️", "🇦🇫", "🇦🇽", "🇦🇱", "🇩🇿", "🇦🇸", "🇦🇩", "🇦🇴", "🇦🇮", "🇦🇶", "🇦🇬", "🇦🇷", "🇦🇲", "🇦🇼", "🇦🇺", "🇦🇹", "🇦🇿", "🇧🇸", "🇧🇭", "🇧🇩", "🇧🇧", "🇧🇾", "🇧🇪", "🇧🇿", "🇧🇯", "🇧🇲", "🇧🇹", "🇧🇴", "🇧🇦", "🇧🇼", "🇧🇷", "🇮🇴", "🇻🇬", "🇧🇳", "🇧🇬", "🇧🇫", "🇧🇮", "🇰🇭", "🇨🇲", "🇨🇦", "🇮🇨", "🇨🇻", "🇧🇶", "🇰🇾", "🇨🇫", "🇹🇩", "🇨🇱", "🇨🇳", "🇨🇽", "🇨🇨", "🇨🇴", "🇰🇲", "🇨🇬", "🇨🇩", "🇨🇰", "🇨🇷", "🇨🇮", "🇭🇷", "🇨🇺", "🇨🇼", "🇨🇾", "🇨🇿", "🇩🇰", "🇩🇯", "🇩🇲", "🇩🇴", "🇪🇨", "🇪🇬", "🇸🇻", "🇬🇶", "🇪🇷", "🇪🇪", "🇪🇹", "🇪🇺", "🇫🇰", "🇫🇴", "🇫🇯", "🇫🇮", "🇫🇷", "🇬🇫", "🇵🇫", "🇹🇫", "🇬🇦", "🇬🇲", "🇬🇪", "🇩🇪", "🇬🇭", "🇬🇮", "🇬🇷", "🇬🇱", "🇬🇩", "🇬🇵", "🇬🇺", "🇬🇹", "🇬🇬", "🇬🇳", "🇬🇼", "🇬🇾", "🇭🇹", "🇭🇳", "🇭🇰", "🇭🇺", "🇮🇸", "🇮🇳", "🇮🇩", "🇮🇷", "🇮🇶", "🇮🇪", "🇮🇲", "🇮🇱", "🇮🇹", "🇯🇲", "🇯🇵", "🇯🇪", "🇯🇴", "🇰🇿", "🇰🇪", "🇰🇮", "🇽🇰", "🇰🇼", "🇰🇬", "🇱🇦", "🇱🇻", "🇱🇧", "🇱🇸", "🇱🇷", "🇱🇾", "🇱🇮", "🇱🇹", "🇱🇺", "🇲🇴", "🇲🇰", "🇲🇬", "🇲🇼", "🇲🇾", "🇲🇻", "🇲🇱", "🇲🇹", "🇲🇭", "🇲🇶", "🇲🇷", "🇲🇺", "🇾🇹", "🇲🇽", "🇫🇲", "🇲🇩", "🇲🇨", "🇲🇳", "🇲🇪", "🇲🇸", "🇲🇦", "🇲🇿", "🇲🇲", "🇳🇦", "🇳🇷", "🇳🇵", "🇳🇱", "🇳🇨", "🇳🇿", "🇳🇮", "🇳🇪", "🇳🇬", "🇳🇺", "🇳🇫", "🇰🇵", "🇲🇵", "🇳🇴", "🇴🇲", "🇵🇰", "🇵🇼", "🇵🇸", "🇵🇦", "🇵🇬", "🇵🇾", "🇵🇪", "🇵🇭", "🇵🇳", "🇵🇱", "🇵🇹", "🇵🇷", "🇶🇦", "🇷🇪", "🇷🇴", "🇷🇺", "🇷🇼", "🇼🇸", "🇸🇲", "🇸🇹", "🇸🇦", "🇸🇳", "🇷🇸", "🇸🇨", "🇸🇱", "🇸🇬", "🇸🇽", "🇸🇰", "🇸🇮", "🇬🇸", "🇸🇧", "🇸🇴", "🇿🇦", "🇰🇷", "🇸🇸", "🇪🇸", "🇱🇰", "🇧🇱", "🇸🇭", "🇰🇳", "🇱🇨", "🇵🇲", "🇻🇨", "🇸🇩", "🇸🇷", "🇸🇿", "🇸🇪", "🇨🇭", "🇸🇾", "🇹🇼", "🇹🇯", "🇹🇿", "🇹🇭", "🇹🇱", "🇹🇬", "🇹🇰", "🇹🇴", "🇹🇹", "🇹🇳", "🇹🇷", "🇹🇲", "🇹🇨", "🇹🇻", "🇻🇮", "🇺🇬", "🇺🇦", "🇦🇪", "🇬🇧", "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "🏴󠁧󠁢󠁷󠁬󠁳󠁿", "🇺🇳", "🇺🇸", "🇺🇾", "🇺🇿", "🇻🇺", "🇻🇦", "🇻🇪", "🇻🇳", "🇼🇫", "🇪🇭", "🇾🇪", "🇿🇲", "🇿🇼"]
};
async function fetchGuildEmojis() {
    try {
        const response = await fetch('/api/guild-emojis');
        if (!response.ok) throw new Error('API Error');
        guildEmojis = await response.json();
        renderGuildEmojis();
    } catch (err) {
        console.error('Failed to fetch guild emojis:', err);
        const grid = document.getElementById('guildEmojiGrid');
        if (grid) grid.innerHTML = `<div class="no-emojis">${AI_T.errLoad || 'Failed to load emojis'}</div>`;
    }
}
function renderGuildEmojis() {
    const grid = document.getElementById('guildEmojiGrid');
    if (!grid) return;
    grid.innerHTML = '';
    if (guildEmojis.length === 0) {
        grid.innerHTML = `<div class="no-emojis">${AI_T.noCustom || 'No custom emojis'}</div>`;
        return;
    }
    guildEmojis.forEach(emoji => {
        const div = document.createElement('div');
        div.className = 'emoji-item';
        const url = `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`;
        div.innerHTML = `<img src="${url}" alt="${emoji.name}" title=":${emoji.name}:">`;
        div.onclick = () => addEmoji(emoji.id, emoji.name, url, true);
        div.onmouseenter = () => updatePreview(emoji.name, AI_T.guildEmojis || 'Server Emojis', url, true);
        grid.appendChild(div);
    });
}
function initPicker() {
    const standardSection = document.getElementById('standardSection');
    if (!standardSection) return;
    standardSection.innerHTML = '';
    Object.keys(standardEmojiCategories).forEach(cat => {
        if (cat === 'recent' || cat === 'guild') return;
        const section = document.createElement('div');
        section.className = 'emoji-category-section-neo';
        section.id = `${cat}Section`;
        const title = document.createElement('div');
        title.className = 'category-section-title';
        title.innerText = getCategoryTitle(cat);
        section.appendChild(title);
        const grid = document.createElement('div');
        grid.className = 'emoji-grid-neo';
        standardEmojiCategories[cat].forEach(emoji => {
            const div = document.createElement('div');
            div.className = 'emoji-item';
            div.innerHTML = `<span>${emoji}</span>`;
            div.onclick = () => addEmoji(null, emoji, null, false);
            div.onmouseenter = () => updatePreview(emoji, getCategoryTitle(cat), null, false);
            grid.appendChild(div);
        });
        section.appendChild(grid);
        standardSection.appendChild(section);
    });
    renderRecentEmojis();
    document.querySelectorAll('.cat-btn').forEach(btn => {
        btn.onclick = () => {
            const cat = btn.dataset.cat;
            const target = document.getElementById(`${cat}Section`);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        };
    });
}
function getCategoryTitle(cat) {
    const titles = {
        smileys: AI_T.smileys || 'People', nature: AI_T.nature || 'Nature', food: AI_T.food || 'Food',
        activities: AI_T.activities || 'Activities', travel: AI_T.travel || 'Travel', objects: AI_T.objects || 'Objects',
        symbols: AI_T.symbols || 'Symbols', flags: AI_T.flags || 'Flags'
    };
    return titles[cat] || cat;
}
function updatePreview(name, cat, url, isCustom) {
    const previewBox = document.getElementById('previewBox');
    const previewName = document.getElementById('previewName');
    if (!previewBox || !previewName) return;
    if (isCustom) {
        previewBox.innerHTML = `<img src="${url}" style="width: 32px; height: 32px;">`;
    } else {
        previewBox.innerHTML = `<span style="font-size: 32px;">${name}</span>`;
    }
    previewName.innerText = isCustom ? `:${name}:` : name;
}
function renderRecentEmojis() {
    const grid = document.getElementById('recentEmojiGrid');
    if (!grid) return;
    grid.innerHTML = '';
    if (recentEmojis.length === 0) {
        document.getElementById('recentSection').style.display = 'none';
        return;
    }
    document.getElementById('recentSection').style.display = 'block';
    recentEmojis.forEach(emoji => {
        const div = document.createElement('div');
        div.className = 'emoji-item';
        if (emoji.id) {
            div.innerHTML = `<img src="${emoji.url}" alt="${emoji.name}">`;
            div.onclick = () => addEmoji(emoji.id, emoji.name, emoji.url, true);
        } else {
            div.innerHTML = `<span>${emoji.name}</span>`;
            div.onclick = () => addEmoji(null, emoji.name, null, false);
        }
        grid.appendChild(div);
    });
}
const selectedEmojis = new Set();
window.addEmoji = function(id, name, url, isCustom) {
    const emojiKey = id || name;
    if (selectedEmojis.has(emojiKey)) return;
    if (selectedEmojis.size >= 100) {
        alert(AI_T.max100 || 'Max 100 emojis');
        return;
    }
    selectedEmojis.add(emojiKey);
    updateReactionsInput();
    const container = document.getElementById('selectedEmojis');
    const div = document.createElement('div');
    div.className = 'selected-emoji';
    div.innerHTML = `
        ${isCustom ? `<img src="${url}" style="width:20px;height:20px;object-fit:contain;">` : `<span style="font-size: 1.1rem; line-height: 1;">${name}</span>`}
        ${isCustom ? `<span style="font-size: 0.8rem; opacity: 0.8;">:${name}:</span>` : ''}
        <span style="cursor:pointer; display:inline-flex; align-items:center; opacity:0.6; margin-right:4px; transition: opacity 0.2s;" onmouseenter="this.style.opacity='1'" onmouseleave="this.style.opacity='0.6'" onclick="removeEmoji(this, '${emojiKey}')">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </span>
    `;
    container.appendChild(div);
    recentEmojis = [{id, name, url}, ...recentEmojis.filter(e => (e.id || e.name) !== emojiKey)].slice(0, 24);
    localStorage.setItem('recent_emojis', JSON.stringify(recentEmojis));
    renderRecentEmojis();
}
window.removeEmoji = function(el, key) {
    const item = el.closest('.selected-emoji');
    if (item) item.remove();
    selectedEmojis.delete(key);
    updateReactionsInput();
}
window.updateReactionsInput = function() {
    const input = document.getElementById('reactionsInput');
    if (input) {
        input.value = Array.from(selectedEmojis).join(',');
    }
}
window.toggleEmojiPicker = function(e) {
    if (e) e.stopPropagation();
    const picker = document.getElementById('emojiPicker');
    if (!picker) return;
    const isShown = picker.style.display === 'flex';
    picker.style.display = isShown ? 'none' : 'flex';
}
window.filterEmojis = function() {
    const val = document.getElementById('emojiFilter').value.toLowerCase();
    document.querySelectorAll('.emoji-item').forEach(item => {
        const title = (item.querySelector('img')?.title || item.innerText).toLowerCase();
        item.style.display = title.includes(val) ? 'flex' : 'none';
    });
}
window.previewImage = function(input) {
    const preview = document.getElementById('imagePreview');
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = e => {
            preview.innerHTML = `<img src="${e.target.result}">`;
        };
        reader.readAsDataURL(input.files[0]);
    }
};
window.openCreateModal = function() {
    document.getElementById('modalTitle').innerText = AI_T.addTitle || 'Add Interaction';
    document.getElementById('interactionId').value = '';
    document.getElementById('interactionForm').reset();
    document.getElementById('selectedEmojis').innerHTML = '';
    selectedEmojis.clear();
    document.getElementById('imagePreview').innerHTML = `
        <div class="upload-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
        </div>
        <div class="upload-text-wrap">
            <span class="upload-title">${AI_T.uploadTitle || "Upload Image"}</span>
            <span class="upload-desc">${AI_T.uploadDesc || "PNG, JPG, GIF up to 8MB"}</span>
        </div>`;
    document.getElementById('isEnabledCheckbox').checked = true;
    document.getElementById('isEnabledInput').value = 'true';
    document.getElementById('replyToBots').checked = false;
    const picker = document.getElementById('emojiPicker');
    if (picker) picker.style.display = 'none';
    document.getElementById('interactionModal').style.display = 'flex';
    const channelSelect = document.querySelector('.roles-multiselect.channels-select');
    if (channelSelect) {
        channelSelect.querySelector('.selected-tags').innerHTML = `<span class="placeholder">${AI_T.pickCh || 'Select channel...'}</span>`;
        channelSelect.querySelector('input[type="hidden"]').value = '';
    }
}
window.closeModal = function() {
    document.getElementById('interactionModal').style.display = 'none';
}
window.editInteraction = function(id) {
    const inter = existingInteractions.find(i => i._id === id);
    if (!inter) return;
    window.openCreateModal();
    document.getElementById('modalTitle').innerText = AI_T.editTitle || 'Edit Interaction';
    document.getElementById('interactionId').value = inter._id;
    document.getElementById('messageContent').value = inter.actions && inter.actions.message ? inter.actions.message : '';
    document.getElementById('replyToBots').checked = !!inter.replyToBots;
    const isEnabled = inter.isEnabled !== false;
    document.getElementById('isEnabledCheckbox').checked = isEnabled;
    document.getElementById('isEnabledInput').value = isEnabled ? 'true' : 'false';
    const channel = inter.channelId;
    const channelSelect = document.querySelector('.roles-multiselect.channels-select');
    if (channelSelect) {
        const opt = channelSelect.querySelector(`.role-option[data-id="${channel}"]`);
        if (opt) opt.click();
    }
    if (inter.actions && inter.actions.reactions) {
        inter.actions.reactions.forEach(react => {
            const isCustom = react.length > 5; 
            if (isCustom) {
                const url = `https://cdn.discordapp.com/emojis/${react}.png`;
                addEmoji(react, 'custom', url, true);
            } else {
                addEmoji(null, react, null, false);
            }
        });
    }
    if (inter.actions && inter.actions.image) {
        document.getElementById('imagePreview').innerHTML = `<img src="${inter.actions.image}">`;
    }
}
document.addEventListener('pjax:complete', () => {
    fetchGuildEmojis();
    initPicker();
});
