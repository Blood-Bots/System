const { auditLogTypes, handleProtection } = require("../guard");

module.exports = (client) => {
    client.on("inviteDelete", async (invite) => {
        if (!invite || !invite.guild) return;
        await handleProtection({
            guild: invite.guild,
            protectionType: "protection-invite-delete",
            auditType: auditLogTypes["protection-invite-delete"],
            targetId: invite.code,
            reason: "Anti protection: unauthorized invite deletion"
        });
    });
};
