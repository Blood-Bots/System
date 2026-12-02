const mongoose = require("mongoose");

const autoReplySchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      index: true,
    },
    trigger: {
      type: String,
      required: true,
    },
    response: {
      type: String,
      required: true,
    },
    allowedRoles: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

autoReplySchema.index({ guildId: 1, trigger: 1 }, { unique: true });

module.exports = mongoose.model("AutoReply", autoReplySchema);
