const { isProtectionEnabled, isWhitelisted, punishIfNeeded, recordFirewallLog, getViolationLimitAndAction, countViolations } = require("../guard");

async function checkDiscordLinks(message) {
    if (!message.guild || !message.content) return false;

    const discordInviteRegex = /(?:discord\.gg\/|discordapp\.com\/invite\/|discord\.com\/invite\/)([a-zA-Z0-9\-]+)/i;
    if (!discordInviteRegex.test(message.content)) return false;

    const protectionType = 'protection-discordLinks';
    const enabled = await isProtectionEnabled(message.guild.id, protectionType);
    if (!enabled) return false;

    const whitelisted = await isWhitelisted(message.guild, message.author.id, protectionType);
    if (whitelisted) return false;

    await message.delete().catch(() => null);

    const userTag = message.author.username || message.author.tag || 'Unknown';

    const punishStatus = await punishIfNeeded(
        message.guild,
        message.author.id,
        protectionType,
        "Security: Unauthorized Discord Server Link"
    );

    if (punishStatus !== 'none') {
        const { action } = await getViolationLimitAndAction(message.guild.id, protectionType);
        
        let logType = 'BAN';
        let actionWord = 'Banned';
        let actionPresent = 'Quarantine (Ban)';

        if (action === 'kick') {
            logType = 'KICK';
            actionWord = 'Kicked';
            actionPresent = 'Kick';
        } else if (action === 'removeRoles') {
            logType = 'REMOVE_ROLES';
            actionWord = 'Stripped of Roles';
            actionPresent = 'Strip Roles';
        }

        if (punishStatus === 'success') {
            await recordFirewallLog(
                message.guild.id,
                logType,
                `Quarantined (${actionWord}) user for posting Discord links.`,
                message.author.id,
                userTag,
                message.guild,
                'success',
                message.channel.id
            );
        } else if (punishStatus === 'failed') {
            await recordFirewallLog(
                message.guild.id,
                logType,
                `Attempted to ${actionPresent} user for posting Discord links.`,
                message.author.id,
                userTag,
                message.guild,
                'failed',
                message.channel.id
            );
        }
    } else {
        const { limit } = await getViolationLimitAndAction(message.guild.id, protectionType);
        const violationCount = await countViolations(message.guild.id, message.author.id);
        await recordFirewallLog(
            message.guild.id,
            'VIOLATION',
            `Prevented unauthorized action: Discord server link`,
            message.author.id,
            userTag,
            message.guild,
            null,
            message.channel.id,
            { violationCount, limit }
        );
    }

    return true;
}

async function checkLinks(message) {
    if (!message.guild || !message.content) return false;

    const urlRegex = /(https?:\/\/[^\s]+)/gi;
    if (!urlRegex.test(message.content)) return false;

    const protectionType = 'protection-links';
    const enabled = await isProtectionEnabled(message.guild.id, protectionType);
    if (!enabled) return false;

    const whitelisted = await isWhitelisted(message.guild, message.author.id, protectionType);
    if (whitelisted) return false;

    await message.delete().catch(() => null);

    const userTag = message.author.username || message.author.tag || 'Unknown';

    const punishStatus = await punishIfNeeded(
        message.guild,
        message.author.id,
        protectionType,
        "Security: Unauthorized Link"
    );

    if (punishStatus !== 'none') {
        const { action } = await getViolationLimitAndAction(message.guild.id, protectionType);
        
        let logType = 'BAN';
        let actionWord = 'Banned';
        let actionPresent = 'Quarantine (Ban)';

        if (action === 'kick') {
            logType = 'KICK';
            actionWord = 'Kicked';
            actionPresent = 'Kick';
        } else if (action === 'removeRoles') {
            logType = 'REMOVE_ROLES';
            actionWord = 'Stripped of Roles';
            actionPresent = 'Strip Roles';
        }

        if (punishStatus === 'success') {
            await recordFirewallLog(
                message.guild.id,
                logType,
                `Quarantined (${actionWord}) user for posting unauthorized links.`,
                message.author.id,
                userTag,
                message.guild,
                'success',
                message.channel.id
            );
        } else if (punishStatus === 'failed') {
            await recordFirewallLog(
                message.guild.id,
                logType,
                `Attempted to ${actionPresent} user for posting unauthorized links.`,
                message.author.id,
                userTag,
                message.guild,
                'failed',
                message.channel.id
            );
        }
    } else {
        const { limit } = await getViolationLimitAndAction(message.guild.id, protectionType);
        const violationCount = await countViolations(message.guild.id, message.author.id);
        await recordFirewallLog(
            message.guild.id,
            'VIOLATION',
            `Prevented unauthorized action: Unapproved link`,
            message.author.id,
            userTag,
            message.guild,
            null,
            message.channel.id,
            { violationCount, limit }
        );
    }

    return true;
}

module.exports = {
    checkDiscordLinks,
    checkLinks
};
