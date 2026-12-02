const mongoose = require("mongoose");

const ticketStatsSchema = new mongoose.Schema(
  {
    channelId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    ticketNumber: {
      type: Number,
      default: 0,
      index: true,
    },
    ticketType: {
      type: String,
      default: "الدعم الفني",
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    claimedBy: {
      type: String,
      default: null,
      index: true,
    },
    firstResponseBy: {
      type: String,
      default: null,
      index: true,
    },
    firstResponseAt: {
      type: Date,
      default: null,
    },
    firstResponseTimeSeconds: {
      type: Number,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    closedBy: {
      type: String,
      default: null,
    },
    resolutionTimeSeconds: {
      type: Number,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

ticketStatsSchema.index({ firstResponseBy: 1, createdAt: -1 });
ticketStatsSchema.index({ closedBy: 1, createdAt: -1 });

module.exports = mongoose.model("TicketStats", ticketStatsSchema);

