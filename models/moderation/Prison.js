const mongoose = require("mongoose");

const prisonSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  userId: { type: String, required: true },
  moderatorId: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  roles: { type: [String], default: [] },
  reason: { type: String, default: "No reason provided" },
  createdAt: { type: Date, default: Date.now },
});

prisonSchema.index({ guildId: 1, userId: 1 });
prisonSchema.index({ expiresAt: 1 });

module.exports = mongoose.model("Prison", prisonSchema);
