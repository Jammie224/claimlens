const express = require("express");
const path = require("path");
const demo = process.env.DEMO_MODE === "true";
if (demo) process.env.CLAIM_DB = process.env.REVIEW_DB = ":memory:";
const db = require("./db");

const app = express();

const HTTP_PORT = process.env.PORT || 8080;
app.get("/health", (req, res) => res.json({ok:true}));
const ensureAdmin = demo ? require("./demo")(app,db) : require("./auth")(app);
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/claims", (req, res) => {
  try {
    const claims = db
      .prepare(
        `
      SELECT claim_id,
             subsidiary,
             invoice_no,
             claimed_amount_cents,
             submitted_date
      FROM claims
      ORDER BY claim_id
    `,
      )
      .all();

    res.json(claims);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Unable to retrieve claims." });
  }
});

app.get("/api/claims/missing-invoice", (req, res) => {
  try {
    const claims = db
      .prepare(
        `
      SELECT claim_id,
             subsidiary,
             invoice_no,
             claimed_amount_cents,
             submitted_date
      FROM claims
      WHERE invoice_no IS NULL
         OR TRIM(invoice_no) = ''
      ORDER BY claim_id
    `,
      )
      .all();

    res.json(claims);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Unable to check missing invoices." });
  }
});

app.get("/api/claims/duplicates", (req, res) => {
  try {
    const duplicates = db
      .prepare(
        `
      SELECT subsidiary,
             invoice_no,
             claimed_amount_cents,
             COUNT(*) AS claim_count
      FROM claims
      WHERE invoice_no IS NOT NULL
        AND TRIM(invoice_no) <> ''
      GROUP BY subsidiary,
               invoice_no,
               claimed_amount_cents
      HAVING COUNT(*) > 1
      ORDER BY subsidiary,
               invoice_no,
               claimed_amount_cents
    `,
      )
      .all();

    res.json(duplicates);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Unable to check duplicate claims." });
  }
});

app.get("/api/claims/amount-mismatches", (req, res) => {
  try {
    const mismatches = db
      .prepare(
        `
      SELECT c.claim_id,
             c.subsidiary,
             c.invoice_no,
             c.claimed_amount_cents,
             SUM(i.amount_cents) AS items_total_cents,
             c.claimed_amount_cents - SUM(i.amount_cents)
               AS difference_cents
      FROM claims c
      JOIN claim_items i
        ON c.claim_id = i.claim_id
      GROUP BY c.claim_id,
               c.subsidiary,
               c.invoice_no,
               c.claimed_amount_cents
      HAVING c.claimed_amount_cents <> SUM(i.amount_cents)
      ORDER BY c.claim_id
    `,
      )
      .all();

    res.json(mismatches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Unable to check claim amounts." });
  }
});

app.use("/api/reviews", require("./reviews")(db));
app.use("/api/claims", ensureAdmin, require("./claims"));
app.get("/api/history", (req, res) => {
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000)
    return res.status(400).json({message: "Invalid page."});
  res.json(db.prepare("SELECT * FROM audit.history ORDER BY id DESC LIMIT 25 OFFSET ?").all((page-1)*25));
});
app.use("/api", (req, res) => res.status(404).json({message: "Route not found."}));
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({message: err.publicMessage || (status >= 500 ? "Database error." : "Invalid request.")});
});

if (require.main === module) {
  const host = process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1";
  app.listen(HTTP_PORT, host, err => {
    if (err) throw err;
    console.log("http://" + host + ":" + HTTP_PORT);
  });
}
module.exports = app;
