const express = require("express");
const User = require("../models/User");

const router = express.Router();

router.get("/artists", async (req, res) => {
  try {
    const {
      location,
      maxPrice,
      ratingMin,
      artType,
      maxDays,
      sortBy = "rating",
    } = req.query;

    const filter = { role: "artist" };

    if (location) {
      filter.location = { $regex: location, $options: "i" };
    }

    if (maxPrice) {
      filter.pricePerArt = { $lte: Number(maxPrice) };
    }

    if (ratingMin) {
      filter.ratingAvg = { $gte: Number(ratingMin) };
    }

    if (artType) {
      filter.artType = { $in: [artType] };
    }

    if (maxDays) {
      filter.avgCompletionDays = { $lte: Number(maxDays) };
    }

    let sort = {};
    if (sortBy === "rating") sort = { ratingAvg: -1 };
    else if (sortBy === "price") sort = { pricePerArt: 1 };
    else if (sortBy === "time") sort = { avgCompletionDays: 1 };
    else sort = { createdAt: -1 };

    const artists = await User.find(filter)
      .select("-passwordHash -email -phone -address")
      .sort(sort);

    res.json(artists);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Search failed" });
  }
});

module.exports = router;

