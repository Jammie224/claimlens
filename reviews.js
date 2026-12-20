const express = require("express");
const { DatabaseSync } = require("node:sqlite");

module.exports = function reviewRouter(db, filename) {
  const router = express.Router();
  const reviews = new DatabaseSync(filename);
  reviews.exec(`CREATE TABLE IF NOT EXISTS reviews (
    claim_id INTEGER PRIMARY KEY, status TEXT NOT NULL, note TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  const queue = db.prepare(`
    WITH totals AS (
      SELECT claim_id, SUM(amount_cents) AS total FROM claim_items GROUP BY claim_id
    )
    SELECT c.*, total,
      CASE WHEN COALESCE(TRIM(invoice_no),'') = '' THEN 1 ELSE 0 END AS missing,
      CASE WHEN TRIM(invoice_no) <> '' THEN COUNT(*) OVER (
        PARTITION BY subsidiary, invoice_no, claimed_amount_cents
      ) ELSE 0 END AS matches,
      claimed_amount_cents - total AS difference
    FROM claims c LEFT JOIN totals USING (claim_id) ORDER BY claim_id
  `);
  router.get("/", (req, res) => {
    const saved = new Map(reviews.prepare("SELECT * FROM reviews").all().map(r => [r.claim_id, r]));
    res.json(queue.all().map(c => ({
      ...c, status: "Open", note: "", ...saved.get(c.claim_id)
    })));
  });
  router.param("id", (req, res, next, id) => {
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))
      return res.status(400).json({message: "Invalid claim ID."});
    if (!db.prepare("SELECT 1 FROM claims WHERE claim_id = ?").get(id))
      return res.status(404).json({message: "Claim not found."});
    next();
  });
  router.get("/:id/items", (req, res) => {
    res.json(db.prepare("SELECT * FROM claim_items WHERE claim_id = ? ORDER BY item_id").all(req.params.id));
  });
  router.put("/:id", express.json({ limit: "8kb" }), (req, res) => {
    const {status, note} = req.body || {};
    if (!["Open", "Investigating", "Resolved"].includes(status) ||
        typeof note !== "string" || note.length > 500)
      return res.status(400).json({message: "Choose a valid status and enter up to 500 characters."});
    res.json(reviews.prepare(`
      INSERT INTO reviews (claim_id,status,note) VALUES (?,?,?)
      ON CONFLICT(claim_id) DO UPDATE SET status=excluded.status,
        note=excluded.note, updated_at=CURRENT_TIMESTAMP RETURNING *
    `).get(req.params.id, status, note.trim()));
  });
  return router;
};
