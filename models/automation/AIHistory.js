const mongoose = require("mongoose");

const aiHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
    },
    channelId: {
      type: String,
      required: true,
    },
    history: [
      {
        role: {
          type: String,
          required: true,
          enum: ["user", "model"],
        },
        parts: [
          {
            text: {
              type: String,
              required: true,
            },
          },
        ],
      },
    ],
  },
  {
    timestamps: true,
  }
);

aiHistorySchema.index({ userId: 1 }, { unique: true });

module.exports = mongoose.model("AIHistory", aiHistorySchema);
