const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  userId: String,
  guildId: String,
  dailyCount: { type: Number, default: 0 }
});

module.exports = mongoose.model("DailyMessages", schema);