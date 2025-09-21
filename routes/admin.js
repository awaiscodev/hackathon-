
const express = require("express")
const User = require("../models/User")
const Campaign = require("../models/Campaign")
const Donation = require("../models/Donation")
const { auth, requireRole } = require("../middleware/auth")

const router = express.Router()

// Get all users (for super admin)
router.get("/users", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const { role, status, page = 1, limit = 50 } = req.query
    const query = {}

    if (role) {
      query.role = role
    }
    if (status) {
      query.verificationStatus = status
    }

    const users = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    const total = await User.countDocuments(query)

    res.json({
      users,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get all NGOs for admin review
router.get("/ngos", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query
    const query = { role: "ngo" }

    if (status) {
      query.verificationStatus = status
    }

    const ngos = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    const total = await User.countDocuments(query)

    res.json({
      ngos,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Approve user
router.put("/users/:id/approve", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    user.verificationStatus = "approved"
    await user.save()

    res.json({ message: "User approved successfully", user: { ...user.toObject(), password: undefined } })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Reject user
router.put("/users/:id/reject", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    user.verificationStatus = "rejected"
    await user.save()

    res.json({ message: "User rejected successfully", user: { ...user.toObject(), password: undefined } })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Delete user (super admin only)
router.delete("/users/:id", auth, requireRole(["super_admin"]), async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    // Prevent deleting super admin
    if (user.role === "super_admin") {
      return res.status(403).json({ message: "Cannot delete super admin" })
    }

    await User.findByIdAndDelete(req.params.id)
    res.json({ message: "User deleted successfully" })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Update NGO verification status
router.patch("/ngos/:id/verify", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const { status, reason } = req.body

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" })
    }

    const ngo = await User.findById(req.params.id)
    if (!ngo || ngo.role !== "ngo") {
      return res.status(404).json({ message: "NGO not found" })
    }

    ngo.verificationStatus = status
    if (reason) {
      ngo.verificationReason = reason
    }

    await ngo.save()

    res.json({ message: `NGO ${status} successfully`, ngo })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

router.get("/stats", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const [
      totalUsers,
      totalNGOs,
      pendingNGOs,
      approvedNGOs,
      totalDonors,
      totalAdmins,
      totalCampaigns,
      activeCampaigns,
      totalDonations,
      totalRaisedResult,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "ngo" }),
      User.countDocuments({ role: "ngo", verificationStatus: "pending" }),
      User.countDocuments({ role: "ngo", verificationStatus: "approved" }),
      User.countDocuments({ role: "donor" }),
      User.countDocuments({ role: { $in: ["admin", "super_admin"] } }),
      Campaign.countDocuments(),
      Campaign.countDocuments({ status: "active" }),
      Donation.countDocuments(),
      Donation.aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]),
    ])

    res.json({
      totalUsers,
      totalNGOs,
      pendingNGOs,
      approvedNGOs,
      totalDonors,
      totalAdmins,
      totalCampaigns,
      activeCampaigns,
      totalDonations,
      totalAmount: totalRaisedResult[0]?.total || 0,
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

router.get("/all-donations", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query

    const donations = await Donation.find()
      .populate("donorId", "name email")
      .populate("campaignId", "title")
      .sort({ donatedAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    const total = await Donation.countDocuments()

    res.json({
      donations,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get all campaigns for admin review
router.get("/campaigns", auth, requireRole(["admin", "super_admin"]), async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query
    const query = {}

    if (status) {
      query.status = status
    }

    const campaigns = await Campaign.find(query)
      .populate("createdBy", "name email verificationStatus")
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    const total = await Campaign.countDocuments(query)

    res.json({
      campaigns,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: "Server error" })
  }
})

module.exports = router
