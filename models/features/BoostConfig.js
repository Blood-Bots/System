const mongoose = require("mongoose");

const boostConfigSchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    channelId: {
      type: String,
      default: "",
    },
    messageText: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("BoostConfig", boostConfigSchema);
