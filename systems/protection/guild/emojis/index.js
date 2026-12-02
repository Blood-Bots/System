const registerEmojiCreate = require("./create");
const registerEmojiDelete = require("./delete");
const registerEmojiUpdate = require("./update");

module.exports = (client) => {
    registerEmojiCreate(client);
    registerEmojiDelete(client);
    registerEmojiUpdate(client);
};
