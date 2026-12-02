const mongoose = require('mongoose');

const violationSchema = new mongoose.Schema({
  guild_id: {
    type: String,
    required: true,
    index: true
  },
  user_id: {
    type: String,
    required: true,
    index: true
  },
  protection_type: {
    type: String,
    required: true
  },
  created_at: {
    type: Number,
    required: true,
    default: () => Date.now()
  }
});

violationSchema.index({ guild_id: 1, user_id: 1 });

module.exports = mongoose.model('Violation', violationSchema);
