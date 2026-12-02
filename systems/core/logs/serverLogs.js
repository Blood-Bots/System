const { sendLog, formatLogDate } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const emojis = require('../../../data/emojis');

module.exports = (client, fetchAuditLog) => {
    client.on('inviteCreate', async (invite) => {
        if (!invite.guild) return;
        await sendLog(client, invite.guild.id, "invite_created", {
            title: `${emojis.link} Invite Created`,
            thumbnail: invite.guild.iconURL({ dynamic: true }),
            description: `**Code:** \`${invite.code}\`\n**Channel:** ${invite.channel}\n**Inviter:** ${invite.inviter || 'Unknown'}\n**Max Uses:** ${invite.maxUses === 0 ? 'Unlimited' : invite.maxUses}\n**Duration:** ${invite.maxAge === 0 ? 'Infinite' : invite.maxAge + 's'}`,
            footer: `Logs - Invite Create • ${formatLogDate()}`
        });
    });

    client.on('inviteDelete', async (invite) => {
        if (!invite.guild) return;
        await sendLog(client, invite.guild.id, "invite_deleted", {
            title: `${emojis.error} Invite Deleted`,
            thumbnail: invite.guild.iconURL({ dynamic: true }),
            description: `**Code:** \`${invite.code}\`\n**Channel:** ${invite.channel}`,
            footer: `Logs - Invite Delete • ${formatLogDate()}`
        });
    });

    client.on('guildUpdate', async (oldG, newG) => {
        const entry = await fetchAuditLog(newG, AuditLogEvent.GuildUpdate, 1000);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();
        const iconUrl = newG.iconURL({ dynamic: true });
        
        if (oldG.name !== newG.name) await sendLog(client, newG.id, "server_name_updated", { title: "🏠 Server Name Updated", thumbnail: iconUrl, description: `**Before:** ${oldG.name}\n**After:** ${newG.name}\n**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.icon !== newG.icon) await sendLog(client, newG.id, "server_icon_updated", { title: "🖼️ Server Icon Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.banner !== newG.banner) await sendLog(client, newG.id, "server_banner_updated", { title: "🎨 Server Banner Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.splash !== newG.splash || oldG.discoverySplash !== newG.discoverySplash) await sendLog(client, newG.id, "splash_updated", { title: "✨ Splash Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        
        if (oldG.premiumTier !== newG.premiumTier) {
            if (oldG.premiumTier < newG.premiumTier) await sendLog(client, newG.id, "boost_level_increased", { title: "🚀 Boost Level Increased", thumbnail: iconUrl, description: `**New Level:** ${newG.premiumTier}`, footer: `Logs - Server Boost • ${dateFooter}` });
            else await sendLog(client, newG.id, "boost_level_decreased", { title: "📉 Boost Level Decreased", thumbnail: iconUrl, description: `**New Level:** ${newG.premiumTier}`, footer: `Logs - Server Boost • ${dateFooter}` });
        }
        if (oldG.vanityURLCode !== newG.vanityURLCode) await sendLog(client, newG.id, "vanity_url_updated", { title: "🌐 Vanity URL Updated", thumbnail: iconUrl, description: `**New URL:** ${newG.vanityURLCode}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.ownerId !== newG.ownerId) await sendLog(client, newG.id, "ownership_transferred", { title: "👑 Ownership Transferred", thumbnail: iconUrl, description: `**Old Owner:** <@${oldG.ownerId}>\n**New Owner:** <@${newG.ownerId}>`, footer: `Logs - Server Update • ${dateFooter}` });
        
        if (oldG.afkChannelId !== newG.afkChannelId || oldG.afkTimeout !== newG.afkTimeout) await sendLog(client, newG.id, "afk_channel_updated", { title: "💤 AFK Channel Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.features.length !== newG.features.length) await sendLog(client, newG.id, "server_features_updated", { title: "⚙️ Server Features Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.verificationLevel !== newG.verificationLevel) await sendLog(client, newG.id, "verification_level_updated", { title: "🛡️ Verification Level Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.explicitContentFilter !== newG.explicitContentFilter) await sendLog(client, newG.id, "content_filter_updated", { title: "🔍 Content Filter Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.defaultMessageNotifications !== newG.defaultMessageNotifications) await sendLog(client, newG.id, "default_notifications_updated", { title: "🔔 Default Notifications Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.systemChannelId !== newG.systemChannelId) await sendLog(client, newG.id, "system_channel_updated", { title: "📢 System Channel Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.mfaLevel !== newG.mfaLevel) await sendLog(client, newG.id, "mfa_level_updated", { title: "🔐 MFA Level Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.nsfwLevel !== newG.nsfwLevel) await sendLog(client, newG.id, "nsfw_level_updated", { title: "🔞 NSFW Level Updated", thumbnail: iconUrl, description: `**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
        if (oldG.preferredLocale !== newG.preferredLocale) await sendLog(client, newG.id, "preferred_locale_updated", { title: `${emojis.country2} Preferred Locale Updated`, thumbnail: iconUrl, description: `**Before:** ${oldG.preferredLocale}\n**After:** ${newG.preferredLocale}\n**By:** ${executor}`, footer: `Logs - Server Update • ${dateFooter}` });
    });
};
