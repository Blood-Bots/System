const mongoose = require("mongoose");

const inviteJoinSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true },
    inviteeId: { type: String, required: true, index: true },
    inviterId: { type: String, default: null, index: true },
    inviteType: { type: String, default: "unknown" },
    inviteCode: { type: String, default: null },
    active: { type: Boolean, default: true, index: true },
    joinedAt: { type: Date, default: Date.now },
    leftAt: { type: Date, default: null },
  },
  { timestamps: true }
);

inviteJoinSchema.index({ guildId: 1 });
inviteJoinSchema.index({ guildId: 1, inviteeId: 1 }, { unique: true });

module.exports = mongoose.model("InviteJoin", inviteJoinSchema);
