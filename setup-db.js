const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

fs.mkdirSync(path.join(__dirname, "database"), {
  recursive: true,
});

const dbPath = path.join(__dirname, "database", "claimlens.db");
const db = new DatabaseSync(dbPath);

const schemaPath = path.join(__dirname, "sql", "schema.sql");
const schema = fs.readFileSync(schemaPath, "utf8");

db.exec(schema);

console.log("Database initialized successfully.");

const tables = db
  .prepare(
    `
    SELECT name
    FROM sqlite_schema
    WHERE type = 'table'
      AND name IN ('claims', 'claim_items')
    ORDER BY name
`,
  )
  .all();

console.table(tables);

db.close();
