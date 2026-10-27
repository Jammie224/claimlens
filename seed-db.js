const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const dbPath = path.join(__dirname, "database", "claimlens.db");
const db = new DatabaseSync(dbPath);

const seedPath = path.join(__dirname, "sql", "seed.sql");
const seed = fs.readFileSync(seedPath, "utf8");

db.exec(seed);

const claims = db
  .prepare(
    `
    SELECT claim_id,
           subsidiary,
           invoice_no,
           claimed_amount_cents / 100.0 AS claimed_amount_cad,
           submitted_date
    FROM claims
    ORDER BY claim_id
`,
  )
  .all();

console.table(claims);

db.close();
