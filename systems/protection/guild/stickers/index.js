const registerStickerCreate = require("./create");
const registerStickerDelete = require("./delete");
const registerStickerUpdate = require("./update");

module.exports = (client) => {
    registerStickerCreate(client);
    registerStickerDelete(client);
    registerStickerUpdate(client);
};
