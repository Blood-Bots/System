const mongoose = require("mongoose");

const azkarConfigSchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    azkarEnabled: {
      type: Boolean,
      default: true,
    },
    azkarChannelId: {
      type: String,
      default: null,
    },
    azkarInterval: {
      type: String,
      enum: ["30s", "1m", "2m", "5m", "10m", "15m", "30m", "60m"],
      default: "15m",
    },

    prayerEnabled: {
      type: Boolean,
      default: true,
    },
    prayerChannelId: {
      type: String,
      default: null,
    },
    prayerCity: {
      type: String,
      default: "Cairo",
    },
    prayerCountry: {
      type: String,
      default: "Egypt",
    },
    prayerMethod: {
      type: Number,
      default: 5,
    },

    quranEnabled: {
      type: Boolean,
      default: true,
    },
    quranChannelId: {
      type: String,
      default: null,
    },
    quranInterval: {
      type: String,
      enum: ["30s", "1m", "2m", "5m", "10m", "15m", "30m", "60m"],
      default: "30m",
    },

    hadithEnabled: {
      type: Boolean,
      default: true,
    },
    hadithChannelId: {
      type: String,
      default: null,
    },
    hadithInterval: {
      type: String,
      enum: ["30s", "1m", "2m", "5m", "10m", "15m", "30m", "60m"],
      default: "60m",
    },

    sabahMasaaEnabled: {
      type: Boolean,
      default: true,
    },
    sabahMasaaChannelId: {
      type: String,
      default: null,
    },
    sabahMasaaInterval: {
      type: String,
      enum: ["30s", "1m", "2m", "5m", "10m", "15m", "30m", "60m"],
      default: "60m",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("AzkarConfig", azkarConfigSchema);
