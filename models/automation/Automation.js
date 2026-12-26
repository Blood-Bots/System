const mongoose = require("mongoose");

const embedPayloadSchema = new mongoose.Schema(
  {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    color: { type: String, default: "#e63946" },
    footer: { type: String, default: "" },
  },
  { _id: false }
);

const automationActionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        "add_role",
        "remove_role",
        "reply_message",
        "reply_embed",
        "send_dm",
        "execute_command",
        "delete_trigger",
      ],
    },
    roleId: { type: String, default: "" },
    messageContent: { type: String, default: "" },
    embed: { type: embedPayloadSchema, default: () => ({}) },
    commandName: { type: String, default: "" },
  },
  { _id: false }
);

const automationSchema = new mongoose.Schema(
  {
    guildId: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    trigger: {
      keyword: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200,
      },
      matchMode: {
        type: String,
        enum: ["exact", "starts_with", "contains"],
        default: "exact",
      },
      caseSensitive: {
        type: Boolean,
        default: false,
      },
    },
    conditions: {
      targetScope: {
        type: String,
        enum: ["all", "specific_roles"],
        default: "all",
      },
      allowedRoleIds: {
        type: [String],
        default: [],
      },
      ignoredRoleIds: {
        type: [String],
        default: [],
      },
      channelScope: {
        type: String,
        enum: ["all", "allowed_only", "ignored_only"],
        default: "all",
      },
      channelIds: {
        type: [String],
        default: [],
      },
      ignoreBots: {
        type: Boolean,
        default: true,
      },
      cooldownSeconds: {
        type: Number,
        default: 0,
        min: 0,
        max: 86400,
      },
    },
    actions: {
      type: [automationActionSchema],
      default: [],
    },
    stats: {
      triggeredCount: {
        type: Number,
        default: 0,
      },
      lastTriggeredAt: {
        type: Date,
        default: null,
      },
    },
    createdBy: {
      type: String,
      default: null,
    },
    updatedBy: {
      type: String,
      default: null,
    },
  },
  {
    collection: "automations",
    timestamps: true,
  }
);

automationSchema.index({ guildId: 1, enabled: 1 });

module.exports =
  mongoose.models.Automation || mongoose.model("Automation", automationSchema);

