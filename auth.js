const session = require("express-session");
const bcrypt = require("bcryptjs");
const { randomBytes } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const express = require("express");

module.exports = function setupAuth(app) {
  const db = new DatabaseSync(process.env.USER_DB || path.join(__dirname, "database", "users.db"));
  db.exec(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE COLLATE NOCASE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('Admin','Reviewer'))
  )`);
  const firstRun = () => !db.prepare("SELECT 1 FROM users LIMIT 1").get();

  const production = process.env.NODE_ENV === "production";
  if (production) {
    if (process.env.SESSION_SECRET?.length >= 32 && process.env.SETUP_KEY?.length >= 24) {
      app.set("trust proxy", 1);
    } else {
      throw Error("Set SESSION_SECRET (32+ characters) and SETUP_KEY (24+ characters).");
    }
  }
  const {rateLimit} = require("express-rate-limit");
  app.use(["/api/login", "/api/setup"], rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true,
    message: {message:"Too many attempts. Try again later."}
  }));
  app.use(session({
    store: new (require("./session-store"))(db),
    name: "claimlens.sid",
    secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: { secure: production, httpOnly: true, sameSite: "strict", maxAge: 8 * 60 * 60 * 1000 }
  }));

  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!["GET", "HEAD"].includes(req.method) && !req.is("application/json"))
      return res.status(415).json({message: "Expected JSON."});
    next();
  });

  function ensureLogin(req, res, next) {
    if (req.session.user) return next();
    if (req.path.endsWith(".html") || req.path === "/") return res.redirect("/login.html");
    res.status(401).json({message: "Please sign in."});
  }

  function ensureAdmin(req, res, next) {
    if (req.session.user.role === "Admin") return next();
    res.status(403).json({message: "Admin access required."});
  }

  const json = express.json({limit: "2kb"});
  app.get("/api/session", (req, res) => {
    res.json({user: req.session.user || null, setup: firstRun(), needsKey: production && firstRun()});
  });

  async function createUser(req, res) {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || !/^[a-zA-Z0-9._-]{3,32}$/.test(username))
      return res.status(400).json({message: "Use 3-32 letters, numbers, dots, underscores or hyphens."});
    if (typeof password !== "string" || password.length < 12 || bcrypt.truncates(password))
      return res.status(400).json({message: "Use at least 12 characters and at most 72 bytes."});

    const setup = req.path === "/api/setup";
    const role = setup ? "Admin" : "Reviewer";
    const hash = await bcrypt.hash(password, 12);
    const result = db.prepare(`INSERT INTO users(username,password_hash,role)
      SELECT ?,?,? WHERE ? = 0 OR NOT EXISTS (SELECT 1 FROM users)
      ON CONFLICT(username) DO NOTHING`).run(username, hash, role, Number(setup));
    if (!result.changes)
      return res.status(409).json({message: setup ? "Setup is complete. Please sign in." : "Username already taken."});
    res.status(201).json({username, role});
  }

  app.post("/api/setup", json, (req, res, next) => {
    if (production && req.body?.setupKey !== process.env.SETUP_KEY)
      return res.status(403).json({message:"Incorrect setup key."});
    if (!firstRun()) return res.status(409).json({message: "Setup already complete."});
    next();
  }, createUser);

  app.post("/api/login", json, async (req, res, next) => {
    const { username, password } = req.body || {};
    const account = typeof username === "string" &&
      db.prepare("SELECT * FROM users WHERE username = ?").get(username);
    if (!account || typeof password !== "string" || bcrypt.truncates(password) ||
        !await bcrypt.compare(password, account.password_hash))
      return res.status(401).json({message: "Incorrect username or password."});

    req.session.regenerate(err => {
      if (err) return next(err);
      req.session.user = {username: account.username, role: account.role};
      res.json(req.session.user);
    });
  });

  app.post("/api/logout", (req, res, next) => {
    req.session.destroy(err => {
      if (err) return next(err);
      res.clearCookie("claimlens.sid");
      res.sendStatus(204);
    });
  });

  app.use("/api", ensureLogin);
  app.get(["/", "/index.html"], ensureLogin, (req, res) =>
    res.sendFile(path.join(__dirname, "index.html")));
  app.get("/team.html", ensureLogin, ensureAdmin, (req, res) =>
    res.sendFile(path.join(__dirname, "team.html")));
  app.get("/api/users", ensureAdmin, (req, res) =>
    res.json(db.prepare("SELECT username,role FROM users ORDER BY id").all()));
  app.post("/api/users", ensureAdmin, json, createUser);
  return ensureAdmin;
};
