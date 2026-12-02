const mongoose = require("mongoose");

const staffRatingSchema = new mongoose.Schema(
  {
    staffId: {
      type: String,
      required: true,
      index: true,
    },
    staffName: {
      type: String,
      default: "Unknown",
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    userName: {
      type: String,
      default: "Unknown",
    },
    channelId: {
      type: String,
      default: null,
    },
    ticketNumber: {
      type: Number,
      default: null,
    },
    ticketType: {
      type: String,
      default: "الدعم الفني",
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    feedback: {
      type: String,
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

staffRatingSchema.index({ staffId: 1, createdAt: -1 });

module.exports = mongoose.model("StaffRating", staffRatingSchema);

