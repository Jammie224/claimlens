const express = require("express");
const db = require("./db");

const app = express();

const HTTP_PORT = process.env.PORT || 8080;

app.get("/", (req, res) => {
  res.send("<h1>ClaimLens</h1><p>Warranty Claim Validation System</p>");
});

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

app.listen(HTTP_PORT, () => {
  console.log(`Server running at http://localhost:${HTTP_PORT}`);
});
