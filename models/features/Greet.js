const mongoose = require("mongoose");

const greetSchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    channels: {
      type: [String],
      default: [],
    },
    message: {
      type: String,
      default: "Welcome To %server% , %user% !.",
    },
    deleteTime: {
      type: Number,
      default: 5,
      min: 1,
      max: 15,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Greet", greetSchema);
