const { auditLogTypes, handleProtection } = require("../guard");

module.exports = async (channel, entry) => {
    const protectionType = "protection-webhooks-create";

    await handleProtection({
        guild: channel.guild,
        protectionType,
        auditType: auditLogTypes[protectionType],
        targetId: entry.target?.id,
        reason: "Anti protection: unauthorized webhook create",
        channelId: channel.id,
        restore: async (auditEntry) => {
            const webhookId = auditEntry?.target?.id || auditEntry?.targetId || entry?.target?.id;
            if (!webhookId) return;
            const webhooks = await channel.fetchWebhooks().catch(() => null);
            let webhook = webhooks?.get(webhookId);
            if (!webhook) {
                webhook = await channel.client.fetchWebhook(webhookId).catch(() => null);
            }
            if (webhook) await webhook.delete("Anti protection restore").catch(() => null);
        }
    });
};
