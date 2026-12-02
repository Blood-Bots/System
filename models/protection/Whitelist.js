const mongoose = require('mongoose');

const whitelistSchema = new mongoose.Schema({
  guild_id: {
    type: String,
    required: true,
    index: true
  },
  entity_id: {
    type: String,
    required: true
  },
  entity_type: {
    type: String,
    enum: ['user', 'role'],
    required: true
  },
  protection_type: {
    type: String,
    required: true
  },
  enabled: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

whitelistSchema.index(
  { guild_id: 1, entity_id: 1, entity_type: 1, protection_type: 1 },
  { unique: true }
);

module.exports = mongoose.model('Whitelist', whitelistSchema);
