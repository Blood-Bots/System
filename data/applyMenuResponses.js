
const emojis = require("./emojis");

module.exports = [
  {
    value: "rename",
    label: "Rename",
    emoji: emojis.ticketRename,
    response: null, 
  },
  {
    value: "add",
    label: "Add A User",
    emoji: emojis.ticketAdd,
    response: null,
  },
];
