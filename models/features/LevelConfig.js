const mongoose = require("mongoose");

const levelRewardSchema = new mongoose.Schema(
  {
    level: { type: Number, required: true, min: 1 },
    type: { type: String, enum: ["chat", "voice", "both"], default: "chat" },
    roleId: { type: String, required: true }
  },
  { _id: false }
);

const levelConfigSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, unique: true, index: true },
    enabled: { type: Boolean, default: false },
    channelId: { type: String, default: "" },
    messageText: {
      type: String,
      default: "🎉 مبروك يا {user}! وصلت إلى **لفل {level}** في {type}!"
    },
    rewards: { type: [levelRewardSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.models.LevelConfig || mongoose.model("LevelConfig", levelConfigSchema);

