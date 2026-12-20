const express = require("express");


module.exports = function reviewRouter(db) {
  const {transaction, record} = require("./history")(db);
  const router = express.Router();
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
    const saved = new Map(db.prepare("SELECT * FROM audit.reviews").all().map(r => [r.claim_id, r]));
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
    res.json(transaction(() => {
      const saved = db.prepare(`
      INSERT INTO audit.reviews (claim_id,status,note) VALUES (?,?,?)
      ON CONFLICT(claim_id) DO UPDATE SET status=excluded.status,
        note=excluded.note, updated_at=CURRENT_TIMESTAMP RETURNING *
    `).get(req.params.id, status, note.trim());
      record(req.session.user, req.params.id, status, saved.note);
      return saved;
    }));
  });
  return router;
};
