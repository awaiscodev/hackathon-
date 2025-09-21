const express = require("express")
const Campaign = require("../models/Campaign")
const { auth, requireRole } = require("../middleware/auth")
const mongoose = require("mongoose") // Added for ObjectId validation

const router = express.Router()

// Get all campaigns with filters and search
router.get("/", async (req, res) => {
  try {
    const { category, search, status = "active" } = req.query
    const filter = { status }

    if (category && category !== "all") {
      filter.category = category
    }

    let query = Campaign.find(filter).populate("createdBy", "name email")

    if (search) {
      query = query.find({
        $or: [{ title: { $regex: search, $options: "i" } }, { description: { $regex: search, $options: "i" } }],
      })
    }

    const campaigns = await query.sort({ createdAt: -1 })

    res.json(campaigns)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get single campaign
router.get("/:id", async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id).populate("createdBy", "name email")

    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" })
    }

    res.json(campaign)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Create campaign (NGO only)
router.post("/", auth, requireRole(["ngo"]), async (req, res) => {
  try {
    const { title, description, category, goalAmount } = req.body

    const campaign = new Campaign({
      title,
      description,
      category,
      goalAmount,
      createdBy: req.user._id,
    })

    await campaign.save()
    await campaign.populate("createdBy", "name email")

    res.status(201).json(campaign)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Update campaign (NGO only, own campaigns)
router.put("/:id", auth, requireRole(["ngo"]), async (req, res) => {
  try {
    const { title, description, category, goalAmount, status } = req.body

    const campaign = await Campaign.findById(req.params.id)

    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" })
    }

    if (campaign.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to update this campaign" })
    }

    campaign.title = title || campaign.title
    campaign.description = description || campaign.description
    campaign.category = category || campaign.category
    campaign.goalAmount = goalAmount || campaign.goalAmount
    campaign.status = status || campaign.status

    await campaign.save()
    await campaign.populate("createdBy", "name email")

    res.json(campaign)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Delete campaign (NGO only, own campaigns)
router.delete("/:id", auth, requireRole(["ngo"]), async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id)

    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" })
    }

    if (campaign.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to delete this campaign" })
    }

    await Campaign.findByIdAndDelete(req.params.id)

    res.json({ message: "Campaign deleted successfully" })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get campaigns by NGO
router.get("/ngo/:ngoId", auth, async (req, res) => {
  try {
    console.log("[v0] NGO campaigns request - User ID:", req.user._id)
    console.log("[v0] NGO campaigns request - Requested NGO ID:", req.params.ngoId)

    if (!mongoose.Types.ObjectId.isValid(req.params.ngoId)) {
      console.error("[v0] Invalid NGO ID format:", req.params.ngoId)
      return res.status(400).json({ message: "Invalid NGO ID format" })
    }

    // Ensure user can only access their own campaigns
    if (req.user._id.toString() !== req.params.ngoId.toString()) {
      console.log("[v0] User ID mismatch - User:", req.user._id, "Requested:", req.params.ngoId)
      return res.status(403).json({ message: "Not authorized to access these campaigns" })
    }

    const campaigns = await Campaign.find({ createdBy: req.params.ngoId })
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 })

    console.log("[v0] Found campaigns for NGO:", campaigns.length)
    console.log(
      "[v0] Campaign details:",
      campaigns.map((c) => ({ id: c._id, title: c.title, status: c.status })),
    )

    res.json(campaigns)
  } catch (error) {
    console.error("[v0] NGO campaigns error:", error)
    res.status(500).json({ message: "Server error", error: error.message })
  }
})

module.exports = router
