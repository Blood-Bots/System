const { guildInviteBannerBuffer } = require("./assetData");

const protectionType = "protection-guild-inviteBanner";
const reason = "Anti protection: unauthorized guild invite banner update";

function hasChanged(oldGuild, newGuild, snapshot) {
    const oldSplash = oldGuild.splash ?? snapshot?.splash ?? null;
    return oldSplash !== newGuild.splash;
}

async function restoreData(oldGuild, snapshot) {
    const hash = oldGuild.splash ?? snapshot?.splash ?? null;
    if (!hash) return { splash: null };

    if (snapshot?.splash === hash && snapshot.splashBuffer) {
        return { splash: snapshot.splashBuffer };
    }

    const splash = await guildInviteBannerBuffer(oldGuild, snapshot);
    return splash === undefined ? {} : { splash };
}

module.exports = { protectionType, reason, hasChanged, restoreData };
