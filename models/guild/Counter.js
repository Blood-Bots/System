const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
    },
    count: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

counterSchema.statics.getNextSequence = async function (counterName) {
  const counter = await this.findOneAndUpdate(
    { name: counterName },
    { $inc: { count: 1 } },
    { returnDocument: 'after', upsert: true }
  );
  return counter.count;
};

counterSchema.statics.getCurrentCount = async function (counterName) {
  const counter = await this.findOne({ name: counterName });
  return counter ? counter.count : 0;
};

module.exports = mongoose.model("Counter", counterSchema);
