const mongoose = require('mongoose');

const antiRaidConfigSchema = new mongoose.Schema({
  guild_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  enabled: {
    type: Boolean,
    default: false
  },
  max_account_age: {
    type: String,
    default: '3months' // '1week', '1month', '3months', 'none'
  },
  join_threshold: {
    type: Number,
    default: 15
  },
  window_seconds: {
    type: Number,
    default: 5
  },
  action: {
    type: String,
    default: 'none' // 'none', 'ban', 'mute'
  },
  disable_welcome: {
    type: Boolean,
    default: true
  },
  alert_channel_id: {
    type: String,
    default: null
  },
  start_message: {
    type: String,
    default: "@admins\nA raid has been started and the bot started to take action ...."
  },
  end_message: {
    type: String,
    default: "Raid has ended, Raided Users: [users]"
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('AntiRaidConfig', antiRaidConfigSchema);
