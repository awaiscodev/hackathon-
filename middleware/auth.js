const jwt = require("jsonwebtoken")
const User = require("../models/User")

const auth = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "")

    if (!token) {
      return res.status(401).json({ message: "No token, authorization denied" })
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallback_secret")
    console.log("[v0] Decoded token:", decoded) // Debug log

    const user = await User.findById(decoded.userId).select("-password")
    console.log("[v0] Found user:", user ? { id: user._id, role: user.role, name: user.name } : null) // Debug log

    if (!user) {
      return res.status(401).json({ message: "Token is not valid" })
    }

    req.user = user
    console.log("[v0] Set req.user._id:", req.user._id) // Debug log
    next()
  } catch (error) {
    console.error("[v0] Auth middleware error:", error)
    res.status(401).json({ message: "Token is not valid" })
  }
}

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied. Insufficient permissions." })
    }
    next()
  }
}

module.exports = { auth, requireRole }
