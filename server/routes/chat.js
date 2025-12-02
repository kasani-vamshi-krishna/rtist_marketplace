const express = require("express");
const requireAuth = require("../middleware/auth");
const Message = require("../models/Message");
const User = require("../models/User");

const router = express.Router();

router.get("/conversations", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;

    const messages = await Message.find({
      $or: [{ from: userId }, { to: userId }],
    })
      .sort({ createdAt: -1 })
      .populate("from to", "fullName username profileImage");

    const convoMap = new Map();

    for (const msg of messages) {
      const other =
        String(msg.from._id) === String(userId) ? msg.to : msg.from;

      if (!convoMap.has(String(other._id))) {
        convoMap.set(String(other._id), {
          user: other,
          lastMessage: msg.text,
          lastAt: msg.createdAt,
          unreadCount: 0,
        });
      }
    }

    const unread = await Message.find({ to: userId, seen: false });

    for (const msg of unread) {
      const otherId = String(msg.from);
      if (convoMap.has(otherId)) {
        convoMap.get(otherId).unreadCount++;
      } else {
        const otherUser = await User.findById(msg.from).select(
          "fullName username profileImage"
        );
        if (otherUser) {
          convoMap.set(otherId, {
            user: otherUser,
            lastMessage: msg.text,
            lastAt: msg.createdAt,
            unreadCount: 1,
          });
        }
      }
    }

    res.json(Array.from(convoMap.values()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load conversations" });
  }
});

router.get("/messages/:otherUserId", requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const { otherUserId } = req.params;

    const messages = await Message.find({
      $or: [
        { from: userId, to: otherUserId },
        { from: otherUserId, to: userId },
      ],
    }).sort({ createdAt: 1 });

    await Message.updateMany(
      { to: userId, from: otherUserId, seen: false },
      { $set: { seen: true } }
    );

    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load messages" });
  }
});

router.post("/send", requireAuth, async (req, res) => {
  try {
    const { to, text, orderId } = req.body;

    const msg = await Message.create({
      from: req.userId,
      to,
      text,
      orderId: orderId || null,
    });

    const io = req.app.get("io");
    if (io) {
      io.to(to).emit("newMessage", {
        _id: msg._id,
        from: req.userId,
        to,
        text,
        orderId: msg.orderId,
        createdAt: msg.createdAt,
      });
    }

    res.json({ ok: true, message: msg });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to send message" });
  }
});

module.exports = router;
