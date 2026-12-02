const registerChannelCreate = require("./create");
const registerChannelDelete = require("./delete");
const registerChannelUpdate = require("./update");

module.exports = (client) => {
    registerChannelCreate(client);
    registerChannelDelete(client);
    registerChannelUpdate(client);
};
