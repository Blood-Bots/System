const mongoose = require("mongoose");

const applyTicketSchema = new mongoose.Schema(
  {
    channelId: {
      type: String,
      required: true,
      unique: true,
    },
    number: {
      type: Number,
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
    },
    applyType: {
      type: String,
      required: true,
      default: "تقديم ادارة",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    claimedBy: {
      type: String,
      default: null,
    },
    closed: {
      type: Boolean,
      default: false,
      index: true,
    },
    renamed: {
      type: Boolean,
      default: false,
    },
    addedUsers: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

applyTicketSchema.index({ channelId: 1, closed: 1 });
applyTicketSchema.index({ userId: 1, closed: 1 });

module.exports = mongoose.model("ApplyTicket", applyTicketSchema, "supporttickets");
