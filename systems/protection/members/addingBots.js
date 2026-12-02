const { auditLogTypes, handleProtection } = require("../guard");

module.exports = (client) => {
    client.on("guildMemberAdd", async member => {
        if (!member.user.bot) return;

        await handleProtection({
            guild: member.guild,
            protectionType: "protection-addingBots",
            auditType: auditLogTypes["protection-addingBots"],
            targetId: member.id,
            reason: "Anti protection: unauthorized bot add",
            restore: async () => {
                await member.kick("Anti protection restore").catch(() => null);
            }
        });
    });
};
