const fs = require("node:fs");
const path = require("node:path");
const {parse} = require("csv-parse/sync");

const express = require("express");
const {randomBytes} = require("node:crypto");
const {rateLimit} = require("express-rate-limit");

function newDemo() {
  const db = require("./db")(true);
  const read = name => fs.readFileSync(path.join(__dirname,name),"utf8");
  db.exec(read("sql/seed.sql"));
  const rows = name => parse(read("data/"+name+".csv"),{from_line:2,skip_empty_lines:true});
  for (const row of rows("claims")) db.prepare("INSERT INTO claims VALUES (?,?,?,?,?)").run(...row);
  for (const row of rows("claim_items")) db.prepare("INSERT INTO claim_items VALUES (?,?,?,?)").run(...row);

  const router = express.Router();
  require("./routes")(router, db, adminOnly);
  const users = [{username:"Alex",role:"Admin"},{username:"Sam",role:"Reviewer"}];
  return {db, router, users, user:null, lastVisit:Date.now()};
}

function adminOnly(req,res,next) {
  if (req.session.user.role === "Admin") return next();
  res.status(403).json({message:"Only admins can do that."});
}

module.exports = function demo(app) {
  const visits = new Map();
  const secure = process.env.NODE_ENV === "production";
  if (secure) app.set("trust proxy",1);

  function remove(key) {
    visits.get(key)?.db.close();
    visits.delete(key);
  }

  setInterval(() => {
    for (const [key,visit] of visits) {
      if (Date.now() - visit.lastVisit > 30*60*1000) remove(key);
    }
  },60000).unref();

  app.use(express.json({limit:"100kb"}));
  app.use((req,res,next) => {
    res.set("Cache-Control","no-store");
    if (!["GET","HEAD"].includes(req.method) && !req.is("application/json"))
      return res.status(415).json({message:"Expected JSON."});
    const key = req.headers.cookie?.match(/(?:^|;\s*)claimlensDemo=([a-f0-9]{64})(?:;|$)/)?.[1];
    req.demoKey = key;
    req.visit = visits.get(key);
    if (req.visit) req.visit.lastVisit = Date.now();
    req.session = {user:req.visit?.user};
    next();
  });
  const file = name => path.join(__dirname,name);
  app.get(["/","/index.html"], (req,res) =>
    res.sendFile(file(req.session.user ? "index.html" : "welcome.html")));
  app.get("/login.html", (req,res) => res.sendFile(file("choose.html")));
  app.get("/api/session", (req,res) => res.json({demo:true,user:req.session.user || null}));
  app.get("/api/demo", (req,res) => res.json(req.visit?.users || []));

  app.post("/api/demo", rateLimit({windowMs:60000,limit:30,
    message:{message:"Please wait a minute before trying again."}}), (req,res) => {
    const name = req.body?.username;
    if (!req.visit) {
      if (!["Alex","Sam"].includes(name)) return res.status(400).json({message:"Choose a sample account."});
      if (visits.size >= 40) return res.status(503).json({message:"All demos are busy. Please try later."});
      const key = randomBytes(32).toString("hex");
      req.visit = newDemo();
      visits.set(key,req.visit);
      res.cookie("claimlensDemo",key,{httpOnly:true,sameSite:"lax",secure});
    }
    const user = req.visit.users.find(u=>u.username === name);
    if (!user) return res.status(400).json({message:"Unknown sample account."});
    req.visit.user = user;
    res.json(user);
  });

  app.post("/api/logout",(req,res) => {
    if (req.visit) req.visit.user = null;
    res.sendStatus(204);
  });
  app.post("/api/reset",(req,res) => {
    remove(req.demoKey);
    res.clearCookie("claimlensDemo");
    res.sendStatus(204);
  });
  app.get("/team.html",(req,res,next) => req.session.user ? next() : res.redirect("/login.html"),
    adminOnly,(req,res) => res.sendFile(file("team.html")));

  app.use("/api", (req,res,next) => {
    if (!req.session.user) return res.status(401).json({message:"Choose a demo account."});
    next();
  });
  app.get("/api/users",adminOnly,(req,res) => res.json(req.visit.users));
  app.post("/api/users",adminOnly,(req,res) => {
    const name = req.body?.username;
    const users = req.visit.users;
    if (typeof name !== "string" || !/^[a-zA-Z0-9._-]{3,32}$/.test(name) || users.length >= 10)
      return res.status(400).json({message:"Use a short username. Up to 10 demo accounts."});
    if (users.some(u=>u.username.toLowerCase() === name.toLowerCase()))
      return res.status(409).json({message:"That username is taken."});
    users.push({username:name,role:"Reviewer"});
    res.status(201).json(users.at(-1));
  });
  app.use((req,res,next) => {
    if (!req.path.startsWith("/api/")) return next();
    if (req.method !== "GET" && req.visit.db.prepare("SELECT count(*) n FROM audit.history").get().n >= 100)
      return res.status(409).json({message:"Reset the demo to make more changes."});
    req.visit.router(req,res,next);
  });
};
