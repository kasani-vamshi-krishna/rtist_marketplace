const express = require("express");
const requireAuth = require("../middleware/auth");
const User = require("../models/User");
const Art = require("../models/Art");
const Order = require("../models/Order");

const router = express.Router();

// my profile
router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-passwordHash");
    const gallery = await Art.find({ artistId: req.userId }).sort({
      createdAt: -1,
    });
    res.json({ user, gallery });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load profile" });
  }
});

// public artist profile (for customer clicking thumbnail)
router.get("/artist/:artistId", async (req, res) => {
  try {
    const { artistId } = req.params;
    const artist = await User.findById(artistId)
      .select("-passwordHash -email -phone -address")
      .lean();
    if (!artist || artist.role !== "artist") {
      return res.status(404).json({ message: "Artist not found" });
    }

    const gallery = await Art.find({ artistId }).sort({ createdAt: -1 });

    const reviews = await Order.find({
      artistId,
      rating: { $exists: true },
    })
      .populate("customerId", "fullName username")
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ artist, gallery, reviews });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load artist profile" });
  }
});

// update profile
router.put("/update", requireAuth, async (req, res) => {
  try {
    const {
      bio,
      description,
      location,
      latitude,
      longitude,
      address,
      pricePerArt,
      artType,
      avgCompletionDays,
      profileImage,
      coverImage,
    } = req.body;

    const update = {
      bio,
      description,
      location,
      latitude,
      longitude,
      address,
      pricePerArt,
      avgCompletionDays,
      profileImage,
      coverImage,
    };

    if (artType) {
      update.artType = Array.isArray(artType) ? artType : [artType];
    }

    const user = await User.findByIdAndUpdate(req.userId, update, {
      new: true,
    }).select("-passwordHash");

    res.json({ ok: true, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update profile" });
  }
});

// post art
router.post("/post-art", requireAuth, async (req, res) => {
  try {
    if (req.user.role !== "artist") {
      return res.status(403).json({ message: "Only artists can post art" });
    }

    const { imageUrl, title, description } = req.body;

    const art = await Art.create({
      artistId: req.userId,
      imageUrl,
      title,
      description,
    });

    res.json({ ok: true, art });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to post art" });
  }
});

module.exports = router;
