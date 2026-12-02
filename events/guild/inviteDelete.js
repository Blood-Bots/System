const { logInviteDelete } = require("../../utils/inviteTracker");

module.exports = {
  name: "inviteDelete",
  async execute(invite) {
    await logInviteDelete(invite).catch(() => {});
  },
};
