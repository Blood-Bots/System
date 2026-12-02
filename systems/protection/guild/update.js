const { auditLogTypes, handleProtection } = require("../guard");
const handleVanityUrlProtection = require("./vanityUrl");
const { getSnapshot, rememberGuild, mergeWithSnapshot } = require("./guildSnapshot");
const settings = require("./settings");
const name = require("./name");
const icon = require("./icon");
const banner = require("./banner");
const inviteBanner = require("./inviteBanner");

const guildHandlers = [settings, name, icon, banner, inviteBanner];

module.exports = (client) => {
    client.on("guildUpdate", async (oldGuild, newGuild) => {
        const snapshot = getSnapshot(newGuild.id);
        const vanityChanged = oldGuild.vanityURLCode !== newGuild.vanityURLCode;
        const changedHandlers = guildHandlers.filter((handler) => handler.hasChanged(oldGuild, newGuild, snapshot));
        const merged = mergeWithSnapshot(oldGuild, snapshot);

        let restoredGuild = null;

        for (const handler of changedHandlers) {
            await handleProtection({
                guild: newGuild,
                protectionType: handler.protectionType,
                auditType: auditLogTypes[handler.protectionType],
                targetId: newGuild.id,
                reason: handler.reason,
                restore: async () => {
                    const part = await handler.restoreData(merged, snapshot);
                    if (Object.keys(part).length === 0) return;

                    restoredGuild = await (restoredGuild ?? newGuild).edit({
                        ...part,
                        reason: "Anti protection restore"
                    }).catch(() => null);
                }
            });
        }

        if (vanityChanged) {
            await handleVanityUrlProtection(newGuild);
        }

        await rememberGuild(restoredGuild ?? newGuild);
    });
};
