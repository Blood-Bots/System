const { auditLogTypes, handleProtection } = require("../guard");

module.exports = (client) => {
    client.on("guildAuditLogEntryCreate", async (auditLogEntry, guild) => {
        if (auditLogEntry.action !== auditLogTypes["protection-pruningMembers"]) return;

        await handleProtection({
            guild,
            protectionType: "protection-pruningMembers",
            auditType: auditLogTypes["protection-pruningMembers"],
            reason: "Anti protection: unauthorized member prune"
        });
    });
};
