const mongoose = require('mongoose');

const ResponseSchema = new mongoose.Schema({
  content: { type: String, default: '' },
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  color: { type: String, default: '#5865F2' },
  imageUrl: { type: String, default: '' },
  thumbnailUrl: { type: String, default: '' },
  ephemeral: { type: Boolean, default: true },
}, { _id: false });

const ButtonItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  label: { type: String, required: true },
  style: { type: String, enum: ['Primary', 'Secondary', 'Success', 'Danger'], default: 'Primary' },
  emoji: { type: String, default: '' },
  roleId: { type: String, default: '' },
  response: { type: ResponseSchema, default: () => ({}) },
}, { _id: false });

const SelectOptionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  label: { type: String, required: true },
  description: { type: String, default: '' },
  emoji: { type: String, default: '' },
  roleId: { type: String, default: '' },
  response: { type: ResponseSchema, default: () => ({}) },
}, { _id: false });

const BlockSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { type: String, enum: ['text', 'image', 'buttons', 'select'], required: true },
  content: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  buttons: { type: [ButtonItemSchema], default: [] },
  placeholder: { type: String, default: 'اختر خياراً...' },
  minValues: { type: Number, default: 1 },
  maxValues: { type: Number, default: 1 },
  options: { type: [SelectOptionSchema], default: [] },
}, { _id: false });

const CustomEmbedSchema = new mongoose.Schema({
  guildId: { type: String, required: true, index: true },
  panelId: { type: String, required: true },
  name: { type: String, required: true },
  accentColor: { type: String, default: '#5865F2' },
  channelId: { type: String, default: null },
  messageId: { type: String, default: null },
  blocks: { type: [BlockSchema], default: [] },
  reactionRoles: {
    type: [{
      emoji: { type: String, required: true },
      roleId: { type: String, required: true },
    }],
    default: [],
  },
  createdBy: { type: String, default: null },
}, { timestamps: true });

CustomEmbedSchema.index({ guildId: 1, panelId: 1 }, { unique: true });

module.exports = mongoose.model('CustomEmbed', CustomEmbedSchema);

