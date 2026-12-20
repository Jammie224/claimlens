const express = require("express");
const { parse } = require("csv-parse/sync");

module.exports = function claimRouter(db) {
  const {transaction, record} = require("./history")(db);
  const router = express.Router();
  router.use(express.json({limit: "1mb"}));

  function fail(publicMessage, status = 400) {
    throw Object.assign(new Error(publicMessage), {status, publicMessage});
  }

  function id(value) {
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > 2147483647)
      fail("Invalid record ID.");
    return Number(value);
  }

  function text(value, required = true) {
    if (typeof value !== "string" || value.length > 120 || (required && !value.trim()))
      fail("Check required text fields (120 characters maximum).");
    return value.trim();
  }

  function cents(value) {
    if (!Number.isSafeInteger(value) || value < 0 || value > 999999999)
      fail("Amounts must be whole cents from 0 to 999999999.");
    return value;
  }

  function validate(data) {
    const date = data?.submitted_date;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date)
      fail("Enter a valid date (YYYY-MM-DD).");
    if (!Array.isArray(data.items) || data.items.length > 50) fail("Use up to 50 items per claim.");
    return {
      fields: [text(data.subsidiary), text(data.invoice_no ?? "", false) || null,
        cents(data.claimed_amount_cents), date],
      items: data.items.map(item => [text(item?.description), cents(item.amount_cents)])
    };
  }

  const insert = db.prepare("INSERT INTO claims VALUES (?,?,?,?,?)");
  const addItem = db.prepare("INSERT INTO claim_items VALUES (?,?,?,?)");
  const find = db.prepare("SELECT * FROM claims WHERE claim_id=?");
  const used = db.prepare("SELECT 1 FROM audit.history WHERE claim_id=? LIMIT 1");

  function create(user, data, key, itemIds = null) {
    const {fields, items} = validate(data);
    if (find.get(key) || used.get(key)) fail("Claim #" + key + " already used.", 409);
    insert.run(key, ...fields);
    items.forEach((item,i) => addItem.run(itemIds?.[i] ?? null, key, ...item));
    record(user, key, itemIds ? "Imported" : "Created",
      fields[0] + " · $" + (fields[2]/100).toFixed(2));
    return {claim_id:key};
  }

  router.post("/", (req,res) => {
    res.status(201).json(transaction(() => {
      const next = db.prepare(`SELECT MAX(n) + 1 AS id FROM (
        SELECT COALESCE(MAX(claim_id),0) n FROM claims UNION ALL
        SELECT COALESCE(MAX(claim_id),0) FROM audit.history)`).get();
      return create(req.session.user, req.body, id(next.id));
    }));
  });

  function csv(content, header) {
    if (typeof content !== "string") fail("Choose a CSV file.");
    let rows;
    try {
      rows = parse(content, {bom:true, skip_empty_lines:true, trim:true});
    } catch {
      fail("Check CSV quoting and column counts.");
    }
    if (JSON.stringify(rows.shift()) !== JSON.stringify(header.split(",")))
      fail("Expected columns: " + header);
    if (!rows.length || rows.length > 5000) fail("Upload 1 to 5000 rows per file.");
    return rows;
  }

  function csvCents(value) {
    if (!/^\d+$/.test(value)) fail("Enter CSV amounts as whole cents.");
    return cents(Number(value));
  }

  router.post("/import", (req,res) => {
    const claims = new Map();
    for (const [key,subsidiary,invoice_no,amount,submitted_date] of csv(req.body?.claims,
      "claim_id,subsidiary,invoice_no,claimed_amount_cents,submitted_date")) {
      if (claims.has(id(key))) fail("Repeated claim ID: " + key);
      claims.set(id(key), {subsidiary,invoice_no,claimed_amount_cents:csvCents(amount),
        submitted_date,items:[],itemIds:[],claim_id:id(key)});
    }
    const seen = new Set();
    if (req.body.items) {
      for (const [item,key,description,amount] of csv(req.body.items,
        "item_id,claim_id,description,amount_cents")) {
        const claim = claims.get(id(key));
        if (!claim) fail("Item refers to a claim outside this upload: " + key);
        if (seen.has(id(item)) || db.prepare("SELECT 1 FROM claim_items WHERE item_id=?").get(id(item)))
          fail("Item ID already used: " + item,409);
        seen.add(id(item));
        claim.itemIds.push(id(item));
        claim.items.push({description,amount_cents:csvCents(amount)});
      }
    }
    transaction(() => {
      for (const [key,claim] of claims) create(req.session.user,claim,key,claim.itemIds);
    });
    res.status(201).json({count:claims.size});
  });

  router.put("/:id", (req,res) => {
    const key = id(req.params.id);
    const {fields, items} = validate(req.body);
    transaction(() => {
      const before = find.get(key);
      if (!before) fail("Claim not found.",404);
      db.prepare(`UPDATE claims SET subsidiary=?, invoice_no=?, claimed_amount_cents=?,
        submitted_date=? WHERE claim_id=?`).run(...fields,key);
      const previous = db.prepare("SELECT item_id FROM claim_items WHERE claim_id=? ORDER BY item_id").all(key);
      db.prepare("DELETE FROM claim_items WHERE claim_id=?").run(key);
      items.forEach((item,i) => addItem.run(previous[i]?.item_id ?? null,key,...item));
      db.prepare("UPDATE audit.reviews SET status='Open', updated_at=CURRENT_TIMESTAMP WHERE claim_id=?").run(key);
      record(req.session.user,key,"Edited","Reopened · $" + (before.claimed_amount_cents/100).toFixed(2)
        + " → $" + (fields[2]/100).toFixed(2));
    });
    res.json({claim_id:key});
  });

  router.delete("/:id", (req,res) => {
    const key = id(req.params.id);
    transaction(() => {
      const claim = find.get(key);
      if (!claim) fail("Claim not found.",404);
      db.prepare("DELETE FROM claim_items WHERE claim_id=?").run(key);
      db.prepare("DELETE FROM audit.reviews WHERE claim_id=?").run(key);
      db.prepare("DELETE FROM claims WHERE claim_id=?").run(key);
      record(req.session.user,key,"Deleted",claim.subsidiary);
    });
    res.sendStatus(204);
  });
  return router;
};
