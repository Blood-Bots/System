const { isProtectionEnabled, isWhitelisted, recordFirewallLog, punishIfNeeded } = require("../guard");

module.exports = (client) => {
    client.on("messageDelete", async (message) => {
        if (!message || !message.guild || !message.author || message.author.bot) return;

        const hasUserMentions = message.mentions.users && message.mentions.users.size > 0;
        const hasRoleMentions = message.mentions.roles && message.mentions.roles.size > 0;
        const hasEveryone = message.mentions.everyone;

        if (!hasUserMentions && !hasRoleMentions && !hasEveryone) return;

        const isFresh = Date.now() - message.createdTimestamp < 120000;
        if (!isFresh) return;

        const protectionType = "protection-ghost-ping";
        if (!await isProtectionEnabled(message.guild.id, protectionType)) return;

        if (await isWhitelisted(message.guild, message.author.id, protectionType)) return;

        const userTag = message.author.username || message.author.tag || 'Unknown';
        const mentionCount = (message.mentions.users?.size || 0) + (message.mentions.roles?.size || 0);
        const detailMsg = `Detected Ghost Ping (Deleted message containing ${mentionCount} mentions)`;

        await recordFirewallLog(
            message.guild.id,
            'VIOLATION',
            detailMsg,
            message.author.id,
            userTag,
            message.guild,
            null,
            message.channel?.id
        );
    });
};
