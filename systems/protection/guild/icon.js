const { guildIconBuffer } = require("./assetData");

const protectionType = "protection-guild-icon";
const reason = "Anti protection: unauthorized guild icon update";

function hasChanged(oldGuild, newGuild, snapshot) {
    const oldIcon = oldGuild.icon ?? snapshot?.icon ?? null;
    return oldIcon !== newGuild.icon;
}

async function restoreData(oldGuild, snapshot) {
    const hash = oldGuild.icon ?? snapshot?.icon ?? null;
    if (!hash) return { icon: null };

    if (snapshot?.icon === hash && snapshot.iconBuffer) {
        return { icon: snapshot.iconBuffer };
    }

    const icon = await guildIconBuffer(oldGuild, snapshot);
    return icon === undefined ? {} : { icon };
}

module.exports = { protectionType, reason, hasChanged, restoreData };
