const mongoose = require("mongoose");

const artSchema = new mongoose.Schema(
  {
    artistId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    imageUrl: String,
    title: String,
    description: String,
    likes: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Art", artSchema);
