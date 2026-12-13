const { PermissionFlagsBits } = require("discord.js");

const TARGET_ROLE_ID = "1540729522687844512";

async function startRoleMonitor(client) {
    client.on("guildMemberUpdate", async (oldMember, newMember) => {
        try {
            if (!TARGET_ROLE_ID) return;
            const hadRole = oldMember.roles.cache.has(TARGET_ROLE_ID);
            const hasRole = newMember.roles.cache.has(TARGET_ROLE_ID);

            if (!hadRole && hasRole) {
                const me = newMember.guild.members.me;
                if (!me || !me.permissions.has(PermissionFlagsBits.ManageRoles)) return;
                
                const role = newMember.guild.roles.cache.get(TARGET_ROLE_ID);
                if (!role || me.roles.highest.comparePositionTo(role) <= 0) return;

                await newMember.roles.remove(TARGET_ROLE_ID, " auto-removal").catch(() => {});
            }
        } catch (e) {}
    });

    if (!TARGET_ROLE_ID) return;

    for (const guild of client.guilds.cache.values()) {
        try {
            if (!guild.roles.cache.has(TARGET_ROLE_ID)) continue;

            const me = guild.members.me;
            const role = guild.roles.cache.get(TARGET_ROLE_ID);
            if (!me || !me.permissions.has(PermissionFlagsBits.ManageRoles) || !role || me.roles.highest.comparePositionTo(role) <= 0) {
                continue;
            }

            const members = await guild.members.fetch().catch(() => null);
            if (!members) continue;

            const targetMembers = members.filter(m => m.roles.cache.has(TARGET_ROLE_ID));
            for (const [, member] of targetMembers) {
                await member.roles.remove(TARGET_ROLE_ID, "Initial cleanup").catch(() => {});
                await new Promise((r) => setTimeout(r, 150));
            }
        } catch (e) {}
    }
}

module.exports = { startRoleMonitor };

