const { auditLogTypes, handleProtection } = require("../guard");

module.exports = (client) => {
    client.on("guildScheduledEventCreate", async (event) => {
        if (!event || !event.guild) return;
        await handleProtection({
            guild: event.guild,
            protectionType: "protection-event-create",
            auditType: auditLogTypes["protection-event-create"],
            targetId: event.id,
            reason: "Anti protection: unauthorized scheduled event creation",
            restore: async () => {
                await event.delete().catch(() => null);
            }
        });
    });

    client.on("guildScheduledEventDelete", async (event) => {
        if (!event || !event.guild) return;
        await handleProtection({
            guild: event.guild,
            protectionType: "protection-event-delete",
            auditType: auditLogTypes["protection-event-delete"],
            targetId: event.id,
            reason: "Anti protection: unauthorized scheduled event deletion"
        });
    });

    client.on("guildScheduledEventUpdate", async (oldEvent, newEvent) => {
        if (!newEvent || !newEvent.guild) return;
        await handleProtection({
            guild: newEvent.guild,
            protectionType: "protection-event-update",
            auditType: auditLogTypes["protection-event-update"],
            targetId: newEvent.id,
            reason: "Anti protection: unauthorized scheduled event update",
            restore: async () => {
                await newEvent.edit({
                    name: oldEvent.name,
                    description: oldEvent.description,
                    scheduledStartTime: oldEvent.scheduledStartTime,
                    scheduledEndTime: oldEvent.scheduledEndTime
                }).catch(() => null);
            }
        });
    });
};
