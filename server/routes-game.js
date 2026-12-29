"use strict";

const express = require("express");
const { getDB } = require("./db");
const { requireAuth } = require("./middleware");

const router = express.Router();

// The coin game's score is for fun: the browser counts it and we add it up.
const STEP = 100;            // points come in hundreds
const MAX_ADD = 100_000;     // per request
const MAX_SCORE = 1_000_000_000;

router.use(requireAuth);

const scoreOf = userId =>
  getDB().prepare("SELECT score FROM game_scores WHERE user_id = ?").get(userId)?.score ?? 0;

router.get("/", (req, res) => {
  res.json({ score: scoreOf(req.userId) });
});

router.post("/", (req, res) => {
  const { points } = req.body || {};
  if (!Number.isInteger(points) || points <= 0 || points > MAX_ADD || points % STEP !== 0) {
    return res.status(400).json({ error: "points must be a positive multiple of 100" });
  }
  getDB().prepare(`
    INSERT INTO game_scores (user_id, score) VALUES (@userId, @points)
    ON CONFLICT(user_id) DO UPDATE SET score = MIN(score + @points, @max), updated_at = datetime('now')
  `).run({ userId: req.userId, points, max: MAX_SCORE });
  res.json({ score: scoreOf(req.userId) });
});

module.exports = router;
