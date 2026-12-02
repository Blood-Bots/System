const mongoose = require("mongoose");

const staffTicketSchema = new mongoose.Schema({
  channelId: { type: String, required: true, unique: true },
  number: { type: Number, required: true },
  userId: { type: String, required: true },
  ticketType: { type: String, default: "Staff" },
  createdAt: { type: Date, default: Date.now },
  claimedBy: { type: String, default: null },
  closed: { type: Boolean, default: false },
  renamed: { type: Boolean, default: false },
  closedBy: { type: String },
  closedAt: { type: Date },
  transcript: { type: String },
  rating: { type: Number },
  feedback: { type: String },
  addedUsers: { type: [String], default: [] },
  isStaff: { type: Boolean, default: true },
});

module.exports = mongoose.model("StaffTicket", staffTicketSchema);
