const { isProtectionEnabled, isWhitelisted, punishIfNeeded, recordFirewallLog, getViolationLimitAndAction, countViolations } = require("../guard");

async function checkMentions(message) {
    if (!message.guild || !message.author || message.author.bot) return false;

    const userTag = message.author.username || message.author.tag || 'Unknown';

    if (message.mentions.everyone) {
        const protectionType = 'protection-mentions';
        const enabled = await isProtectionEnabled(message.guild.id, protectionType);
        if (enabled) {
            const whitelisted = await isWhitelisted(message.guild, message.author.id, protectionType);
            if (!whitelisted) {
                await message.delete().catch(() => null);
                await message.member?.timeout(10 * 60 * 1000, "Security: Mentioning @everyone/@here").catch(() => null);

                const punishStatus = await punishIfNeeded(
                    message.guild,
                    message.author.id,
                    protectionType,
                    "Security: Unauthorized @everyone/@here mention"
                );

                if (punishStatus !== 'none') {
                    const { action } = await getViolationLimitAndAction(message.guild.id, protectionType);
                    let logType = action === 'kick' ? 'KICK' : (action === 'removeRoles' ? 'REMOVE_ROLES' : 'BAN');
                    await recordFirewallLog(
                        message.guild.id,
                        logType,
                        `Quarantined user for mentioning @everyone/@here.`,
                        message.author.id,
                        userTag,
                        message.guild,
                        punishStatus === 'success' ? 'success' : 'failed',
                        message.channel.id
                    );
                } else {
                    const { limit } = await getViolationLimitAndAction(message.guild.id, protectionType);
                    const violationCount = await countViolations(message.guild.id, message.author.id);
                    await recordFirewallLog(
                        message.guild.id,
                        'VIOLATION',
                        `Prevented unauthorized action: @everyone/@here mention`,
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
        }
    }

    const totalMentions = (message.mentions.users?.size || 0) + (message.mentions.roles?.size || 0);
    if (totalMentions >= 5) {
        const massProtectionType = 'protection-mass-mention';
        const massEnabled = await isProtectionEnabled(message.guild.id, massProtectionType);
        if (massEnabled) {
            const whitelisted = await isWhitelisted(message.guild, message.author.id, massProtectionType);
            if (!whitelisted) {
                await message.delete().catch(() => null);
                await message.member?.timeout(10 * 60 * 1000, `Security: Mass mentions (${totalMentions})`).catch(() => null);

                const punishStatus = await punishIfNeeded(
                    message.guild,
                    message.author.id,
                    massProtectionType,
                    `Security: Mass Mentions (${totalMentions})`
                );

                if (punishStatus !== 'none') {
                    const { action } = await getViolationLimitAndAction(message.guild.id, massProtectionType);
                    let logType = action === 'kick' ? 'KICK' : (action === 'removeRoles' ? 'REMOVE_ROLES' : 'BAN');
                    await recordFirewallLog(
                        message.guild.id,
                        logType,
                        `Quarantined user for mass mentions (${totalMentions}).`,
                        message.author.id,
                        userTag,
                        message.guild,
                        punishStatus === 'success' ? 'success' : 'failed',
                        message.channel.id
                    );
                } else {
                    const { limit } = await getViolationLimitAndAction(message.guild.id, massProtectionType);
                    const violationCount = await countViolations(message.guild.id, message.author.id);
                    await recordFirewallLog(
                        message.guild.id,
                        'VIOLATION',
                        `Prevented unauthorized action: Mass mentions (${totalMentions})`,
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
        }
    }

    return false;
}

module.exports = {
    checkMentions
};
