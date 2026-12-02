const mongoose = require("mongoose");

const girlsApplyTicketSchema = new mongoose.Schema(
    {
        channelId: {
            type: String,
            required: true,
            unique: true,
        },
        number: {
            type: Number,
            required: true,
            index: true,
        },
        userId: {
            type: String,
            required: true,
        },
        ticketType: {
            type: String,
            required: true,
            default: "تكت توثيق بنات",
        },
        createdAt: {
            type: Date,
            default: Date.now,
        },
        claimedBy: {
            type: String,
            default: null,
        },
        closed: {
            type: Boolean,
            default: false,
            index: true,
        },
        renamed: {
            type: Boolean,
            default: false,
        },
        addedUsers: {
            type: [String],
            default: [],
        },
    },
    {
        timestamps: true,
    }
);

girlsApplyTicketSchema.index({ channelId: 1, closed: 1 });
girlsApplyTicketSchema.index({ userId: 1, closed: 1 });

module.exports = mongoose.model("GirlsApplyTicket", girlsApplyTicketSchema, "girlsapplytickets");
