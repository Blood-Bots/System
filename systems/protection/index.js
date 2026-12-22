const registerChannelProtection = require("./channels");
const registerCategoryProtection = require("./categories");
const registerRoleProtection = require("./roles");
const registerMemberProtection = require("./members");
const registerGuildProtection = require("./guild");
const registerWebhookProtection = require("./webhooks");
const registerPruningProtection = require("./pruning");
const registerScheduledEvents = require("./events/scheduledEvents");
const registerInvites = require("./invites");
const registerGhostPing = require("./ghostping");
const registerTokenGuard = require("./tokenGuard");

module.exports = (client) => {
    registerTokenGuard(client);
    registerChannelProtection(client);
    registerCategoryProtection(client);
    registerRoleProtection(client);
    registerMemberProtection(client);
    registerGuildProtection(client);
    registerWebhookProtection(client);
    registerPruningProtection(client);
    registerScheduledEvents(client);
    registerInvites(client);
    registerGhostPing(client);
};
