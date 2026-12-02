const mongoose = require('mongoose');

const protectionEnableSchema = new mongoose.Schema({
  guild_id: {
    type: String,
    required: true,
    index: true
  },
  protection_type: {
    type: String,
    required: true
  },
  enabled: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

protectionEnableSchema.index(
  { guild_id: 1, protection_type: 1 },
  { unique: true }
);

module.exports = mongoose.model('ProtectionEnable', protectionEnableSchema);
