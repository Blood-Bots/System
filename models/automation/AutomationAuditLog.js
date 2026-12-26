const mongoose = require("mongoose");

const automationAuditLogSchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      index: true,
    },
    automationId: {
      type: String,
      default: null,
      index: true,
    },
    automationName: {
      type: String,
      default: "",
    },
    action: {
      type: String,
      enum: ["create", "update", "toggle", "delete"],
      required: true,
    },
    actorId: {
      type: String,
      required: true,
    },
    actorTag: {
      type: String,
      default: "Unknown",
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    collection: "automation_audit_logs",
    timestamps: { createdAt: true, updatedAt: false },
  }
);

automationAuditLogSchema.index({ guildId: 1, createdAt: -1 });

module.exports =
  mongoose.models.AutomationAuditLog ||
  mongoose.model("AutomationAuditLog", automationAuditLogSchema);

