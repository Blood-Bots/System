const mongoose = require("mongoose");

const guildAnalyticsSchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    date: { type: Date, required: true },
    joins: { type: Number, default: 0 },
    leaves: { type: Number, default: 0 },
    messages: { type: Number, default: 0 },
    voiceMinutes: { type: Number, default: 0 }
}, { timestamps: true });

guildAnalyticsSchema.index({ guildId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("GuildAnalytics", guildAnalyticsSchema);
