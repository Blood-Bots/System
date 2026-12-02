const mongoose = require('mongoose');

const commandPermissionSchema = new mongoose.Schema({
  guild_id: {
    type: String,
    required: true,
    index: true,
  },
  user_id: {
    type: String,
    required: true,
  },
  command: {
    type: String,
    required: true,
  },
}, {
  timestamps: true,
});

commandPermissionSchema.index({ guild_id: 1, user_id: 1, command: 1 }, { unique: true });

module.exports = mongoose.model('CommandPermission', commandPermissionSchema);
