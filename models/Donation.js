const mongoose = require("mongoose")

const donationSchema = new mongoose.Schema({
  donorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  campaignId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Campaign",
    required: true,
  },
  amount: {
    type: Number,
    required: true,
    min: 1,
  },
  donatedAt: {
    type: Date,
    default: Date.now,
  },
})

// Index for efficient queries
donationSchema.index({ donorId: 1, donatedAt: -1 })
donationSchema.index({ campaignId: 1, donatedAt: -1 })

module.exports = mongoose.model("Donation", donationSchema)
