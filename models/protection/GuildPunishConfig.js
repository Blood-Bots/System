const mongoose = require('mongoose');

const guildPunishConfigSchema = new mongoose.Schema({
  guild_id: {
    type: String,
    required: true,
    index: true
  },
  protection_type: {
    type: String,
    required: true
  },
  violation_limit: {
    type: Number,
    default: 5
  },
  action: {
    type: String,
    enum: ['ban', 'kick', 'removeRoles'],
    default: 'ban'
  }
}, {
  timestamps: true
});

guildPunishConfigSchema.index(
  { guild_id: 1, protection_type: 1 },
  { unique: true }
);

module.exports = mongoose.model('GuildPunishConfig', guildPunishConfigSchema);
