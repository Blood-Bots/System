const mongoose = require("mongoose");

const aliasSchema = new mongoose.Schema({
  guildId: {
    type: String,
    required: true,
  },
  commandName: {
    type: String,
    required: true,
  },
  aliases: {
    type: [String],
    default: [],
  },
});

aliasSchema.index({ guildId: 1, commandName: 1 }, { unique: true });

module.exports = mongoose.model("Alias", aliasSchema);
