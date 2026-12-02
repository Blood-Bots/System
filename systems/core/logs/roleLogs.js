const { sendLog, formatLogDate } = require("../../../utils/core/discordLogger");
const { AuditLogEvent } = require("discord.js");
const emojis = require('../../../data/emojis');

module.exports = (client, fetchAuditLog) => {
    client.on('roleCreate', async (role) => {
        const entry = await fetchAuditLog(role.guild, AuditLogEvent.RoleCreate);
        await sendLog(client, role.guild.id, "role_created", {
            title: "🎭 Role Created",
            description: `**Role:** ${role} (${role.name})\n**Color:** \`${role.hexColor}\`${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Role Create • ${formatLogDate()}`
        });
    });

    client.on('roleDelete', async (role) => {
        const entry = await fetchAuditLog(role.guild, AuditLogEvent.RoleDelete);
        await sendLog(client, role.guild.id, "role_deleted", {
            title: `${emojis.ticketDelete} Role Deleted`,
            description: `**Role Name:** \`${role.name}\`${entry ? `\n**By:** ${entry.executor}` : ''}`,
            footer: `Logs - Role Delete • ${formatLogDate()}`
        });
    });

    client.on('roleUpdate', async (oldR, newR) => {
        const entry = await fetchAuditLog(newR.guild, AuditLogEvent.RoleUpdate);
        const executor = entry?.executor || 'Unknown';
        const dateFooter = formatLogDate();

        if (oldR.name !== newR.name) await sendLog(client, newR.guild.id, "role_name_changed", { title: "📝 Role Name Changed", description: `**Role:** ${newR}\n**Before:** \`${oldR.name}\`\n**After:** \`${newR.name}\`\n**By:** ${executor}`, footer: `Logs - Role Update • ${dateFooter}` });
        if (oldR.hexColor !== newR.hexColor) await sendLog(client, newR.guild.id, "role_color_changed", { title: "🎨 Role Color Changed", description: `**Role:** ${newR}\n**Before:** \`${oldR.hexColor}\`\n**After:** \`${newR.hexColor}\`\n**By:** ${executor}`, footer: `Logs - Role Update • ${dateFooter}` });
        if (oldR.icon !== newR.icon) await sendLog(client, newR.guild.id, "role_icon_changed", { title: "🖼️ Role Icon Changed", description: `**Role:** ${newR}\n**By:** ${executor}`, footer: `Logs - Role Update • ${dateFooter}` });
        if (oldR.hoist !== newR.hoist) await sendLog(client, newR.guild.id, "role_display_changed", { title: `${emojis.pin} Role Display Changed`, description: `**Role:** ${newR}\n**Displayed Separately:** ${newR.hoist ? 'Yes' : 'No'}\n**By:** ${executor}`, footer: `Logs - Role Update • ${dateFooter}` });
        if (oldR.mentionable !== newR.mentionable) await sendLog(client, newR.guild.id, "role_mentionable_changed", { title: "🔔 Role Mentionable Changed", description: `**Role:** ${newR}\n**Mentionable:** ${newR.mentionable ? 'Yes' : 'No'}\n**By:** ${executor}`, footer: `Logs - Role Update • ${dateFooter}` });
        if (oldR.permissions.bitfield !== newR.permissions.bitfield) await sendLog(client, newR.guild.id, "role_permissions_changed", { title: "🔐 Role Permissions Changed", description: `**Role:** ${newR}\n**By:** ${executor}`, footer: `Logs - Role Update • ${dateFooter}` });
    });
};
