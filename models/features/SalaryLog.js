const mongoose = require("mongoose");

const salaryLogSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  userId: { type: String, required: true },
  date: { type: Date, required: true },
  messages: { type: Number, default: 0 },
  amount: { type: Number, default: 0 },
  formattedAmount: { type: String, default: "0m" },
  sentAt: { type: Date, default: Date.now }
}, { timestamps: true });

salaryLogSchema.index({ guildId: 1, date: -1 });
salaryLogSchema.index({ guildId: 1, userId: 1, date: -1 });

module.exports = mongoose.models.SalaryLog || mongoose.model("SalaryLog", salaryLogSchema);
