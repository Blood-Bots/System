const registerBanningProtection = require("./banning");
const registerKickingProtection = require("./kicking");
const registerRoleUpdateProtection = require("./roleUpdate");
const registerAddingBotsProtection = require("./addingBots");

module.exports = (client) => {
    registerBanningProtection(client);
    registerKickingProtection(client);
    registerRoleUpdateProtection(client);
    registerAddingBotsProtection(client);
};
