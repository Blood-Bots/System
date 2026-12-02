const registerCategoryCreate = require("./create");
const registerCategoryDelete = require("./delete");
const registerCategoryUpdate = require("./update");

module.exports = (client) => {
    registerCategoryCreate(client);
    registerCategoryDelete(client);
    registerCategoryUpdate(client);
};
