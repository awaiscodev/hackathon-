const express = require("express")
const Donation = require("../models/Donation")
const Campaign = require("../models/Campaign")
const { auth } = require("../middleware/auth")
const mongoose = require("mongoose") // Added for ObjectId validation

const router = express.Router()

// Create donation
router.post("/", auth, async (req, res) => {
  try {
    const { campaignId, amount } = req.body

    // Check if campaign exists and is active
    const campaign = await Campaign.findById(campaignId)
    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" })
    }

    if (campaign.status !== "active") {
      return res.status(400).json({ message: "Campaign is not active" })
    }

    // Create donation
    const donation = new Donation({
      donorId: req.user._id,
      campaignId,
      amount,
    })

    await donation.save()

    // Update campaign raised amount
    campaign.raisedAmount += amount
    await campaign.save()

    // Populate donation details
    await donation.populate([
      { path: "donorId", select: "name email" },
      { path: "campaignId", select: "title" },
    ])

    res.status(201).json(donation)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get donations by donor
router.get("/donor", auth, async (req, res) => {
  try {
    const donations = await Donation.find({ donorId: req.user._id })
      .populate("campaignId", "title category")
      .sort({ donatedAt: -1 })

    res.json(donations)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get donations for a campaign
router.get("/campaign/:campaignId", async (req, res) => {
  try {
    const donations = await Donation.find({ campaignId: req.params.campaignId })
      .populate("donorId", "name")
      .sort({ donatedAt: -1 })

    res.json(donations)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get donation statistics for NGO
router.get("/ngo/stats", auth, async (req, res) => {
  try {
    console.log("[v0] NGO stats request - User object:", req.user)
    console.log("[v0] NGO stats request - User ID:", req.user._id)
    console.log("[v0] NGO stats request - User ID type:", typeof req.user._id)

    if (!req.user || !req.user._id) {
      console.error("[v0] No user ID found in request")
      return res.status(401).json({ message: "User authentication failed" })
    }

    if (!mongoose.Types.ObjectId.isValid(req.user._id)) {
      console.error("[v0] Invalid user ID format:", req.user._id)
      return res.status(400).json({ message: "Invalid user ID format" })
    }

    // Get all campaigns by this NGO
    const campaigns = await Campaign.find({ createdBy: req.user._id })
    console.log("[v0] Found campaigns:", campaigns.length)

    if (campaigns.length === 0) {
      console.log("[v0] No campaigns found for user, returning empty stats")
      return res.json({
        donations: [],
        totalRaised: 0,
        totalDonations: 0,
        totalCampaigns: 0,
      })
    }

    const campaignIds = campaigns.map((c) => c._id)
    console.log("[v0] Campaign IDs:", campaignIds)

    // Get donations for these campaigns
    const donations = await Donation.find({ campaignId: { $in: campaignIds } })
      .populate("campaignId", "title")
      .populate("donorId", "name")
      .sort({ donatedAt: -1 })

    console.log("[v0] Found donations:", donations.length)

    // Calculate total raised
    const totalRaised = donations.reduce((sum, donation) => sum + donation.amount, 0)
    console.log("[v0] Total raised:", totalRaised)

    const result = {
      donations,
      totalRaised,
      totalDonations: donations.length,
      totalCampaigns: campaigns.length,
    }

    console.log("[v0] Sending result:", result)
    res.json(result)
  } catch (error) {
    console.error("[v0] NGO stats error:", error)
    res.status(500).json({ message: "Server error", error: error.message })
  }
})

module.exports = router
