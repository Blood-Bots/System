const mongoose = require("mongoose");

const commandUsageSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  userId: { type: String, required: true },
  commandName: { type: String, required: true },
  dateKey: { type: String, required: true }, // YYYY-MM-DD
  count: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now },
});

commandUsageSchema.index({ guildId: 1, userId: 1, commandName: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model("CommandUsage", commandUsageSchema);

