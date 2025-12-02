const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    artistId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    referenceImageUrl: String,
    status: {
      type: String,
      enum: ["pending", "in_progress", "completed", "cancelled"],
      default: "pending",
    },
    priceAgreed: Number,
    issuedDate: Date,
    deadlineDate: Date,
    completedDate: Date,
    rating: Number,
    reviewText: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
