const { auditLogTypes, handleProtection } = require("../guard");

module.exports = async (channel, entry) => {
    const protectionType = "protection-webhooks-delete";

    await handleProtection({
        guild: channel.guild,
        protectionType,
        auditType: auditLogTypes[protectionType],
        targetId: entry.target?.id,
        reason: "Anti protection: unauthorized webhook delete",
        channelId: channel.id
    });
};
