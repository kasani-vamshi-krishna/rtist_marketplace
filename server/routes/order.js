const express = require("express");
const requireAuth = require("../middleware/auth");
const Order = require("../models/Order");
const User = require("../models/User");

const router = express.Router();

router.post("/", requireAuth, async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({ message: "Only customers can create orders" });
    }

    const { artistId, referenceImageUrl, priceAgreed, deadlineDate } = req.body;

    const artist = await User.findById(artistId);
    if (!artist || artist.role !== "artist") {
      return res.status(400).json({ message: "Invalid artist" });
    }

    const order = await Order.create({
      customerId: req.userId,
      artistId,
      referenceImageUrl,
      priceAgreed,
      issuedDate: new Date(),
      deadlineDate,
      status: "pending",
    });

    res.json({ ok: true, order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to create order" });
  }
});

router.get("/artist", requireAuth, async (req, res) => {
  try {
    if (req.user.role !== "artist") {
      return res.status(403).json({ message: "Only artists can view this" });
    }

    const orders = await Order.find({ artistId: req.userId })
      .populate("customerId", "fullName username")
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load orders" });
  }
});

router.get("/customer", requireAuth, async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({ message: "Only customers can view this" });
    }

    const orders = await Order.find({ customerId: req.userId })
      .populate("artistId", "fullName username")
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load orders" });
  }
});

router.put("/:orderId/status", requireAuth, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (String(order.artistId) !== String(req.userId)) {
      return res.status(403).json({ message: "Not your order" });
    }

    order.status = status;
    if (status === "completed") {
      order.completedDate = new Date();
    }

    await order.save();
    res.json({ ok: true, order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update status" });
  }
});

router.post("/:orderId/rate", requireAuth, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { rating, reviewText } = req.body;

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (String(order.customerId) !== String(req.userId)) {
      return res.status(403).json({ message: "Not your order" });
    }

    order.rating = rating;
    order.reviewText = reviewText;
    await order.save();

    const artist = await User.findById(order.artistId);
    if (artist) {
      const existing = await Order.find({
        artistId: artist._id,
        rating: { $exists: true },
      });

      const ratingCount = existing.length;
      const ratingSum = existing.reduce((sum, o) => sum + o.rating, 0);

      artist.ratingCount = ratingCount;
      artist.ratingAvg = ratingCount ? ratingSum / ratingCount : 0;
      await artist.save();
    }

    res.json({ ok: true, order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to rate order" });
  }
});

module.exports = router;
