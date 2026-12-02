const mongoose = require("mongoose");

const LogsConfigSchema = new mongoose.Schema({
    guildId: { 
        type: String, 
        required: true, 
        unique: true,
        index: true
    },
    events: {
        type: Map,
        of: new mongoose.Schema({
            enabled: { type: Boolean, default: false },
            channelId: { type: String, default: null }
        }, { _id: false }),
        default: {}
    },
    updatedAt: { 
        type: Date, 
        default: Date.now 
    }
});

LogsConfigSchema.pre('save', function() {
    this.updatedAt = Date.now();
});

module.exports = mongoose.model("LogsConfig", LogsConfigSchema);
