const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");

module.exports = function openDatabase(memory = false) {
  const dir = path.join(__dirname, "database");
  const db = new DatabaseSync(memory ? ":memory:" : process.env.CLAIM_DB || path.join(dir, "claimlens.db"));
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname, "sql/schema.sql"), "utf8"));
  db.prepare("ATTACH DATABASE ? AS audit").run(memory ? ":memory:" : process.env.REVIEW_DB || path.join(dir, "reviews.db"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit.reviews (
      claim_id INTEGER PRIMARY KEY, status TEXT NOT NULL, note TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS audit.history (
      id INTEGER PRIMARY KEY, claim_id INTEGER NOT NULL, username TEXT NOT NULL,
      action TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS audit.history_claim ON history(claim_id);
  `);
  return db;
};
