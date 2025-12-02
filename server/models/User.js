const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    fullName: String,
    username: { type: String, unique: true },
    email: { type: String, unique: true },
    phone: { type: String, unique: true },
    passwordHash: String,
    role: { type: String, enum: ["artist", "customer"], required: true },

    // location
    location: String,
    latitude: Number,
    longitude: Number,
    address: String,

    // verification + OTP
    isVerified: { type: Boolean, default: false },

    regOtpCode: String,
    regOtpExpiresAt: Date,

    loginOtpCode: String,
    loginOtpExpiresAt: Date,

    // profile
    profileImage: String,
    coverImage: String,
    bio: String,
    description: String,

    // artist details
    pricePerArt: Number,
    artType: [String],
    avgCompletionDays: Number,
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
