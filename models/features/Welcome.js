const mongoose = require("mongoose");

const welcomeSchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    channelId: {
      type: String,
      default: null,
    },
    message: {
      type: String,
      default: null,
    },
    backgroundImage: {
      type: String,
      default: null,
    },
    avatarX: {
      type: Number,
      default: 512,
    },
    avatarY: {
      type: Number,
      default: 250,
    },
    avatarSize: {
      type: Number,
      default: 150,
    },
    isEnabled: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Welcome", welcomeSchema);
