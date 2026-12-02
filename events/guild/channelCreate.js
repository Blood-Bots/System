const rolePermissions = require('../../config/rolePermissions');
const { PermissionFlagsBits } = require("discord.js");
module.exports = {
    name: "channelCreate",
    execute: async (channel) => {
        if (!channel.guild) return;
        const PRISON_NAME = "ϟ・𝐏rison・الـسـجـن";
        if (channel.name === PRISON_NAME) {
            return;
        }
        try {
            const prisonRoleIds = rolePermissions.PRISON_ROLE_ID;
            if (prisonRoleIds && prisonRoleIds.length > 0) {
                for (const roleId of prisonRoleIds) {
                    if (roleId) {
                        await channel.permissionOverwrites.edit(roleId, {
                            [PermissionFlagsBits.ViewChannel]: false,
                            [PermissionFlagsBits.SendMessages]: false
                        }).catch(() => {});
                    }
                }
            }
        } catch (err) {
            console.error(`[Event: channelCreate] Error applying prison overwrites for channel ${channel.name}:`, err);
        }

        try {
            const muteSystem = require('../../systems/moderation/muteSystem');
            await muteSystem.applyMuteOverwritesToChannel(channel);
        } catch (muteErr) {
            console.error(`[Event: channelCreate] Error applying muted overwrites for channel ${channel.name}:`, muteErr);
        }
    }
};
