const { isProtectionEnabled, isWhitelisted, punishIfNeeded, recordFirewallLog, getViolationLimitAndAction, countViolations } = require("../guard");

const PHISHING_REGEX = /(?:discord-nitro|discoord|discrd|dlscord|free-nitro|gift-nitro|steamcommuniity|steancommunity|steamcomunity|nitro-gift|discord-app|discord-gift|bit\.ly|tinyurl\.com|is\.gd|cutt\.ly|t\.co|goo\.gl|rb\.gy|shorturl\.at)/i;

async function checkPhishingLinks(message) {
    if (!message.guild || !message.content || message.author.bot) return false;

    if (!PHISHING_REGEX.test(message.content)) return false;

    const protectionType = 'protection-anti-phishing';
    const enabled = await isProtectionEnabled(message.guild.id, protectionType);
    if (!enabled) return false;

    const whitelisted = await isWhitelisted(message.guild, message.author.id, protectionType);
    if (whitelisted) return false;

    await message.delete().catch(() => null);

    const userTag = message.author.username || message.author.tag || 'Unknown';

    await message.member?.timeout(10 * 60 * 1000, "Security: Suspicious Scam/Phishing Link").catch(() => null);

    const punishStatus = await punishIfNeeded(
        message.guild,
        message.author.id,
        protectionType,
        "Security: Suspicious Scam/Phishing Link"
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
                `Quarantined (${actionWord}) user for posting phishing/scam link.`,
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
                `Attempted to ${actionPresent} user for posting phishing/scam link.`,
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
            `Prevented unauthorized action: Phishing / Scam link detected`,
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
    checkPhishingLinks
};
