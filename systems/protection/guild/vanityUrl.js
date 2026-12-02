const { auditLogTypes, handleProtection } = require("../guard");

const protectionType = "protection-vanityUrl";

async function handleVanityUrlProtection(guild) {
    await handleProtection({
        guild,
        protectionType,
        auditType: auditLogTypes[protectionType],
        targetId: guild.id,
        reason: "Anti protection: unauthorized vanity url update"
    });
}

module.exports = handleVanityUrlProtection;
