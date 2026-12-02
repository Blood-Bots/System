const { guildBannerBuffer } = require("./assetData");

const protectionType = "protection-guild-banner";
const reason = "Anti protection: unauthorized guild banner update";

function hasChanged(oldGuild, newGuild, snapshot) {
    const oldBanner = oldGuild.banner ?? snapshot?.banner ?? null;
    return oldBanner !== newGuild.banner;
}

async function restoreData(oldGuild, snapshot) {
    const hash = oldGuild.banner ?? snapshot?.banner ?? null;
    if (!hash) return { banner: null };

    if (snapshot?.banner === hash && snapshot.bannerBuffer) {
        return { banner: snapshot.bannerBuffer };
    }

    const banner = await guildBannerBuffer(oldGuild, snapshot);
    return banner === undefined ? {} : { banner };
}

module.exports = { protectionType, reason, hasChanged, restoreData };
