const mongoose = require("mongoose");

const userStatsSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    guildId: { type: String, required: true },
    messages: {
      total: { type: Number, default: 0 },
      monthly: { type: Number, default: 0 },
      lastMonthly: { type: Number, default: 0 },
      weekly: { type: Number, default: 0 },
      lastWeekly: { type: Number, default: 0 },
      daily: { type: Number, default: 0 },
      lastDaily: { type: Number, default: 0 },
      lastResetDate: { type: Date, default: Date.now },
      lastWeeklyResetDate: { type: Date, default: Date.now },
      lastMonthlyResetDate: { type: Date, default: Date.now },
    },
    voice: {
      total: { type: Number, default: 0 },
      monthly: { type: Number, default: 0 },
      lastMonthly: { type: Number, default: 0 },
      weekly: { type: Number, default: 0 },
      lastWeekly: { type: Number, default: 0 },
      daily: { type: Number, default: 0 },
      lastDaily: { type: Number, default: 0 },
      lastResetDate: { type: Date, default: Date.now },
      lastWeeklyResetDate: { type: Date, default: Date.now },
      lastMonthlyResetDate: { type: Date, default: Date.now },
    },
    points: { type: Number, default: 0 },
    chatLevel: { type: Number, default: 0 },
    voiceLevel: { type: Number, default: 0 },
    lastMessageDate: { type: Date },
    lastVoiceDate: { type: Date },
  },
  { timestamps: true }
);

userStatsSchema.index({ guildId: 1, userId: 1 }, { unique: true });
userStatsSchema.index({ guildId: 1, "messages.total": -1 });
userStatsSchema.index({ guildId: 1, "messages.monthly": -1 });
userStatsSchema.index({ guildId: 1, "messages.weekly": -1 });
userStatsSchema.index({ guildId: 1, "messages.daily": -1 });
userStatsSchema.index({ guildId: 1, "voice.total": -1 });
userStatsSchema.index({ guildId: 1, "voice.monthly": -1 });
userStatsSchema.index({ guildId: 1, "voice.weekly": -1 });
userStatsSchema.index({ guildId: 1, "voice.daily": -1 });
userStatsSchema.index({ guildId: 1, points: -1 });

module.exports = mongoose.models.UserStats || mongoose.model("UserStats", userStatsSchema);
