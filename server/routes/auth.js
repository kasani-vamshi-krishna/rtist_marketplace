const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const User = require("../models/User");

const router = express.Router();

const jwtCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
};

function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// SAFE NODEMAILER TRANSPORTER
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST, // smtp.gmail.com
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // Gmail App Password (no spaces)
  },
  tls: { rejectUnauthorized: false },
});

// Reusable OTP Mail Sender
async function sendOtpMail(to, otp, purpose = "OTP") {
  await transporter.sendMail({
    from: process.env.FROM_EMAIL,
    to,
    subject: `Rtist Account - ${purpose}`,
    html: `
      <div style="padding:20px;font-family:Arial;color:#222">
        <h2>Rtist</h2>
        <p>Your ${purpose}:</p>
        <h1 style="font-size:32px;letter-spacing:4px;">${otp}</h1>
        <p>Expires in 10 minutes.</p>
      </div>
    `,
  });
}

// ================= REGISTER =================
router.post("/register-start", async (req, res) => {
  try {
    const {
      fullName,
      username,
      email,
      phone,
      password,
      role,
      location,
      latitude,
      longitude,
      address,
    } = req.body;

    const exists = await User.findOne({
      $or: [{ email }, { username }, { phone }],
    });
    if (exists) return res.status(400).json({ message: "User already exists" });

    const passwordHash = await bcrypt.hash(password, 10);
    const otp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await User.create({
      fullName,
      username,
      email,
      phone,
      passwordHash,
      role,
      location,
      latitude,
      longitude,
      address,
      isVerified: false,
      regOtpCode: otp,
      regOtpExpiresAt: otpExpiresAt,
    });

    await sendOtpMail(email, otp, "Registration OTP");

    res.json({ ok: true, userId: user._id });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: "Registration failed" });
  }
});

// ========== VERIFY REG OTP ==========
router.post("/register-verify-otp", async (req, res) => {
  try {
    const { userId, otp } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(400).json({ message: "User not found" });

    if (new Date() > user.regOtpExpiresAt)
      return res.status(400).json({ message: "OTP expired" });

    if (user.regOtpCode !== otp)
      return res.status(400).json({ message: "Invalid OTP" });

    user.isVerified = true;
    user.regOtpCode = undefined;
    user.regOtpExpiresAt = undefined;
    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res
      .cookie("token", token, jwtCookieOptions)
      .json({ ok: true, user: { id: user._id, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "OTP verification error" });
  }
});

// ========== LOGIN START ==========
router.post("/login-start", async (req, res) => {
  try {
    const { emailOrUsername, password, email } = req.body;

    const user = await User.findOne({
      $or: [{ email: emailOrUsername }, { username: emailOrUsername }],
    });

    if (!user) return res.status(400).json({ message: "User not found" });

    if (!user.isVerified)
      return res.status(400).json({ message: "Account not verified" });

    if (email && email !== user.email)
      return res.status(400).json({ message: "Email mismatch" });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(400).json({ message: "Invalid password" });

    const otp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    user.loginOtpCode = otp;
    user.loginOtpExpiresAt = otpExpiresAt;
    await user.save();

    await sendOtpMail(user.email, otp, "Login OTP");

    res.json({ ok: true, userId: user._id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Login OTP error" });
  }
});

// ========== LOGIN VERIFY ==========
router.post("/login-verify-otp", async (req, res) => {
  try {
    const { userId, otp } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(400).json({ message: "User not found" });

    if (new Date() > user.loginOtpExpiresAt)
      return res.status(400).json({ message: "OTP expired" });

    if (user.loginOtpCode !== otp)
      return res.status(400).json({ message: "Invalid OTP" });

    user.loginOtpCode = undefined;
    user.loginOtpExpiresAt = undefined;
    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res
      .cookie("token", token, jwtCookieOptions)
      .json({ ok: true, user: { id: user._id, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Login OTP verify error" });
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie("token").json({ ok: true });
});

module.exports = router;
