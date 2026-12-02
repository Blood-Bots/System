const mongoose = require("mongoose");

const commandLogSchema = new mongoose.Schema({
  guildId: { type: String, default: null, index: true },
  userId: { type: String, required: true, index: true },
  username: { type: String, default: "Unknown" },
  commandName: { type: String, required: true, index: true },
  type: { type: String, default: "Unknown" },
  channelId: { type: String, default: null },
  channelName: { type: String, default: "Unknown" },
  args: { type: String, default: "" },
  timestamp: { type: Date, default: Date.now, index: true }
});

commandLogSchema.index({ commandName: 1, timestamp: -1 });
commandLogSchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.models.CommandLog || mongoose.model("CommandLog", commandLogSchema);

