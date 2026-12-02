const { auditLogTypes, handleProtection } = require("../guard");

module.exports = (client) => {
    client.on("guildMemberRemove", async member => {
        await handleProtection({
            guild: member.guild,
            protectionType: "protection-kicking",
            auditType: auditLogTypes["protection-kicking"],
            targetId: member.id,
            reason: "Anti protection: unauthorized kick"
        });
    });
};
