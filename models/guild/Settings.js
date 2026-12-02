const mongoose = require("mongoose");

const SettingsSchema = new mongoose.Schema({
    key: { 
        type: String, 
        required: true, 
        unique: true,
        index: true
    },
    value: { 
        type: mongoose.Schema.Types.Mixed, 
        required: true 
    },
    category: { 
        type: String, 
        default: 'general' 
    },
    label: { 
        type: String 
    },
    description: { 
        type: String 
    },
    updatedAt: { 
        type: Date, 
        default: Date.now 
    }
});

SettingsSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model("Settings", SettingsSchema);
