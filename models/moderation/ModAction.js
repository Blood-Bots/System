const mongoose = require("mongoose");

const modActionSchema = new mongoose.Schema({
  guildId: { type: String, required: true },
  targetId: { type: String, required: true },
  targetTag: { type: String, default: null },
  action: {
    type: String,
    required: true,
    enum: [
      'ban',
      'unban',
      'kick',
      'timeout',
      'untimeout',
      'role_add',
      'role_remove',
      'nick',
      'prison',
      'unprison',
      'warn',
      'removewarn',
      'resetwarns'
    ]
  },
  executorId: { type: String, default: null },
  executorTag: { type: String, default: null },
  reason: { type: String, default: null },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  auditId: { type: String, default: null },
  timestamp: { type: Date, default: Date.now }
});

modActionSchema.index({ guildId: 1, targetId: 1, action: 1 });
modActionSchema.index({ guildId: 1, targetId: 1, timestamp: -1 });
modActionSchema.index({ guildId: 1, action: 1, timestamp: -1 });
modActionSchema.index({ guildId: 1, auditId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("ModAction", modActionSchema);
