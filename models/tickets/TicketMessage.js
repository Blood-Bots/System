const mongoose = require("mongoose");

const ticketMessageSchema = new mongoose.Schema({
  channelId: { type: String, required: true },
  messageId: { type: String, required: true, unique: true },
  author: {
    username: String,
    avatar: String,
    id: String,
  },
  content: String,
  timestamp: Date,
  attachments: [
    {
      url: String,
      name: String,
      contentType: String,
    }
  ],
  embeds: { type: Array, default: [] },
  components: { type: Array, default: [] },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }
});

ticketMessageSchema.index({ channelId: 1, timestamp: 1 });

module.exports = mongoose.model("TicketMessage", ticketMessageSchema);
