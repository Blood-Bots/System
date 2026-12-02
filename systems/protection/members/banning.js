const { auditLogTypes, handleProtection } = require("../guard");

module.exports = (client) => {
    client.on("guildBanAdd", async ban => {
        await handleProtection({
            guild: ban.guild,
            protectionType: "protection-banning",
            auditType: auditLogTypes["protection-banning"],
            targetId: ban.user.id,
            reason: "Anti protection: unauthorized ban",
            restore: async () => {
                await ban.guild.members.unban(ban.user.id, "Anti protection restore").catch(() => null);
            }
        });
    });
};
