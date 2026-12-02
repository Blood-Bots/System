const { logInviteCreate } = require("../../utils/inviteTracker");

module.exports = {
  name: "inviteCreate",
  async execute(invite) {
    await logInviteCreate(invite).catch(() => {});
  },
};
