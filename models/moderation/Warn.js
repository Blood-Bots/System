const mongoose = require("mongoose");

const warnSchema = new mongoose.Schema(
  {
    warnId: { type: String, unique: true, required: true },
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    moderatorId: { type: String, required: true },
    reason: { type: String, default: "No reason provided" },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Warn", warnSchema);
