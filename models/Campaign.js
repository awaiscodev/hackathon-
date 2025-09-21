const mongoose = require("mongoose")

const campaignSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    enum: ["health", "education", "disaster", "others"],
    required: true,
  },
  goalAmount: {
    type: Number,
    required: true,
    min: 1,
  },
  raisedAmount: {
    type: Number,
    default: 0,
    min: 0,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  status: {
    type: String,
    enum: ["active", "closed"],
    default: "active",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
})

// Update the updatedAt field before saving
campaignSchema.pre("save", function (next) {
  this.updatedAt = Date.now()
  next()
})

// Virtual for progress percentage
campaignSchema.virtual("progressPercentage").get(function () {
  return Math.min((this.raisedAmount / this.goalAmount) * 100, 100)
})

// Ensure virtual fields are serialized
campaignSchema.set("toJSON", { virtuals: true })

module.exports = mongoose.model("Campaign", campaignSchema)
