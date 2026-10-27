const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const dbPath = path.join(__dirname, "database", "claimlens.db");

const db = new DatabaseSync(dbPath, { readOnly: true });

module.exports = db;
