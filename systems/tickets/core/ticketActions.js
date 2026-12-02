const { closeTicket } = require('./actions/ticketClose');
const { renameTicket } = require('./actions/ticketRename');
const { addUserToTicket, removeUserFromTicket } = require('./actions/ticketUsers');
const { addRoleToTicket, removeRoleFromTicket } = require('./actions/ticketRoles');
const { reopenTicket } = require('./actions/ticketReopen');

module.exports = {
  closeTicket,
  renameTicket,
  addUserToTicket,
  addRoleToTicket,
  removeUserFromTicket,
  removeRoleFromTicket,
  reopenTicket
};
