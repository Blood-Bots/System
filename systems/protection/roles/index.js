const registerRoleCreate = require("./create");
const registerRoleDelete = require("./delete");
const registerRoleUpdate = require("./update");
const registerDangerousPermissions = require("./dangerousPermissions");

module.exports = (client) => {
    registerRoleCreate(client);
    registerRoleDelete(client);
    registerRoleUpdate(client);
    registerDangerousPermissions(client);
};
