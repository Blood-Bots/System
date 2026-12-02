const { createGirlsApplyTicket } = require('./girlsApply/girlsApplyCreation');
const { getGirlsApplyTicketData, saveGirlsApplyTicket, claimGirlsApplyTicket, unclaimGirlsApplyTicket } = require('./girlsApply/girlsApplyData');

module.exports = {
  createGirlsApplyTicket,
  getGirlsApplyTicketData,
  saveGirlsApplyTicket,
  claimGirlsApplyTicket,
  unclaimGirlsApplyTicket
};
