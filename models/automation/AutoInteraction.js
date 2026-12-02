const mongoose = require("mongoose");

const autoInteractionSchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      index: true,
    },
    channelId: {
      type: String,
      required: true,
      index: true,
    },
    replyToBots: {
      type: Boolean,
      default: false,
    },
    actions: {
      reactions: {
        type: [String],
        default: [],
      },
      message: {
        type: String,
        default: "",
      },
      image: {
        type: String,
        default: "",
      },
    },
    isEnabled: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

autoInteractionSchema.index({ guildId: 1, channelId: 1 }, { unique: true });

module.exports = mongoose.model("AutoInteraction", autoInteractionSchema);
