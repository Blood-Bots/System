const mongoose = require("mongoose");

const tempVoiceConfigSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true },
    
    generators: [{
        channelId: { type: String, required: true },
        categoryId: { type: String },
        nameTemplate: { type: String, default: "{user}'s Room" }
    }],

    panel: {
        title: { type: String, default: "Temp Voice Control Panel" },
        description: { type: String, default: "Use the buttons below to manage your temporary voice channel." },
        color: { type: String, default: "#5865f2" },
        footer: { type: String, default: "Click a button to get started" },
        image: { type: String },
        thumbnail: { type: String },
        author: { name: String, iconURL: String }
    },

    buttons: {
        rename: { label: { type: String, default: "Rename" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        limit: { label: { type: String, default: "User Limit" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        privacy: { label: { type: String, default: "Privacy" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        lock: { label: { type: String, default: "Lock" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        unlock: { label: { type: String, default: "Unlock" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        trust: { label: { type: String, default: "Trust" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        untrust: { label: { type: String, default: "Untrust" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        invite: { label: { type: String, default: "Invite" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        kick: { label: { type: String, default: "Kick" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        block: { label: { type: String, default: "Block" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        unblock: { label: { type: String, default: "Unblock" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        delete: { label: { type: String, default: "Delete" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } },
        text: { label: { type: String, default: "Text Chat" }, enabled: { type: Boolean, default: true }, showText: { type: Boolean, default: true } }
    }
});

module.exports = mongoose.model("TempVoiceConfig", tempVoiceConfigSchema);
