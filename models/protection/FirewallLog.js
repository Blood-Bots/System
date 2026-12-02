const mongoose = require('mongoose');

const firewallLogSchema = new mongoose.Schema({
  guild_id: {
    type: String,
    required: true,
    index: true
  },
  event_type: {
    type: String,
    required: true
  },
  details: {
    type: String,
    required: true
  },
  user_id: {
    type: String,
    required: true
  },
  user_tag: {
    type: String,
    required: true,
    default: 'System'
  },
  created_at: {
    type: Number,
    required: true,
    default: () => Date.now()
  }
});

firewallLogSchema.index({ guild_id: 1, created_at: -1 });

module.exports = mongoose.model('FirewallLog', firewallLogSchema);
