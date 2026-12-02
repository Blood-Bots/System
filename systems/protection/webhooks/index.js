const { auditLogTypes } = require("../guard");
const handleWebhookCreate = require("./create");
const handleWebhookDelete = require("./delete");

module.exports = (client) => {
    client.on("webhookUpdate", async (channel) => {
        const logs = await channel.guild.fetchAuditLogs({ limit: 15 }).catch(() => null);
        if (!logs) return;

        const createType = auditLogTypes["protection-webhooks-create"];
        const deleteType = auditLogTypes["protection-webhooks-delete"];

        const entry = logs.entries.find((e) => {
            const isWebhookAction = [createType, deleteType].includes(e.action);
            const isFresh = Date.now() - e.createdTimestamp < 20000;
            const targetChannelId = e.target?.channelId || e.extra?.channel?.id;
            const channelMatches = !targetChannelId || targetChannelId === channel.id;
            return isWebhookAction && isFresh && channelMatches;
        });

        if (!entry) return;

        if (entry.action === createType) {
            await handleWebhookCreate(channel, entry);
        } else if (entry.action === deleteType) {
            await handleWebhookDelete(channel, entry);
        }
    });
};
