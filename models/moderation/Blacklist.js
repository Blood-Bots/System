const mongoose = require("mongoose");

const blacklistSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
    },
    adminId: {
      type: String,
      required: true,
    },
    reason: {
      type: String,
      default: "No reason provided",
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    durationString: {
      type: String,
      default: "Permanent",
    },
  },
  {
    timestamps: true,
  }
);

blacklistSchema.index({ expiresAt: 1 });

module.exports = mongoose.model("Blacklist", blacklistSchema);
