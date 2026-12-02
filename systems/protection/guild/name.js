const protectionType = "protection-guild-name";
const reason = "Anti protection: unauthorized guild name update";

function hasChanged(oldGuild, newGuild, snapshot) {
    const oldName = oldGuild.name ?? snapshot?.name;
    return oldName !== newGuild.name;
}

function restoreData(oldGuild, snapshot) {
    const name = oldGuild.name ?? snapshot?.name;
    return name ? { name } : {};
}

module.exports = { protectionType, reason, hasChanged, restoreData };
