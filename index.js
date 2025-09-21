const express = require("express")
const mongoose = require("mongoose")
const cors = require("cors")
const dotenv = require("dotenv")
const authRoutes = require("./routes/auth")
const campaignRoutes = require("./routes/campaigns")
const donationRoutes = require("./routes/donations")

dotenv.config()

const app = express()

// Middleware
app.use(cors())
app.use(express.json())

// Database connection
mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/donatehub", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})

mongoose.connection.on("connected", () => {
  console.log("Connected to MongoDB")
})

mongoose.connection.on("error", (err) => {
  console.error("MongoDB connection error:", err)
})

// Routes
app.use("/api/auth", authRoutes)
app.use("/api/campaigns", campaignRoutes)
app.use("/api/donations", donationRoutes)

// Health check route
app.get("/api/health", (req, res) => {
  res.json({ message: "DonateHub API is running!" })
})

const PORT = process.env.PORT || 5000
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
