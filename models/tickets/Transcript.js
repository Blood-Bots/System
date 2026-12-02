const mongoose = require("mongoose");
const { nanoid } = require("nanoid");

const transcriptSchema = new mongoose.Schema({
  shortId: {
    type: String,
    unique: true,
    default: () => nanoid(10),
  },
  channelId: {
    type: String,
    required: true,
  },
  channelName: {
    type: String,
    required: true,
  },
  messages: {
    type: Array,
    required: true,
  },
  userId: {
    type: String,
    required: true,
  },
  openerId: String,
  closerId: String,
  closedAt: {
    type: Date,
    default: Date.now,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 60 * 60 * 24 * 30,
  },
});

module.exports = mongoose.model("Transcript", transcriptSchema);
