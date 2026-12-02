const mongoose = require("mongoose");

const giveawaySchema = new mongoose.Schema(
  {
    messageId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    channelId: {
      type: String,
      required: true,
      index: true,
    },
    guildId: {
      type: String,
      required: true,
      index: true,
    },
    hostId: {
      type: String,
      required: true,
    },
    prize: {
      type: String,
      required: true,
    },
    winnerCount: {
      type: Number,
      required: true,
      default: 1,
    },
    endTime: {
      type: Number,
      required: true,
      index: true,
    },
    ended: {
      type: Boolean,
      default: false,
      index: true,
    },
    winners: [
      {
        type: String,
      },
    ],
    requirements: {
      requiredRoleId: { type: String, default: null },
      minMessages: { type: Number, default: 0 },
      boosterOnly: { type: Boolean, default: false },
    },
    multipliers: {
      boosterMultiplier: { type: Number, default: 1 },
      roles: [
        {
          roleId: { type: String },
          multiplier: { type: Number, default: 1 },
        }
      ]
    },
  },
  {
    timestamps: true,
  }
);

giveawaySchema.index({ ended: 1, endTime: 1 });

module.exports = mongoose.model("Giveaway", giveawaySchema);
