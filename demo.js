const fs = require("node:fs");
const path = require("node:path");
const {parse} = require("csv-parse/sync");

module.exports = function demo(app, db) {
  const read = name => fs.readFileSync(path.join(__dirname,name),"utf8");
  db.exec(read("sql/seed.sql"));
  const rows = name => parse(read("data/"+name+".csv"),{from_line:2,skip_empty_lines:true});
  for (const row of rows("claims")) db.prepare("INSERT INTO claims VALUES (?,?,?,?,?)").run(...row);
  for (const row of rows("claim_items")) db.prepare("INSERT INTO claim_items VALUES (?,?,?,?)").run(...row);

  const deny = (req,res) => res.status(403).json({message:"This demo is read-only."});
  app.use((req,res,next) => ["GET","HEAD"].includes(req.method) ? next() : deny(req,res));
  app.get("/api/session",(req,res) => res.json({user:{username:"Guest",role:"Demo"}}));
  app.get(["/","/index.html"],(req,res) => res.sendFile(path.join(__dirname,"index.html")));
  app.get("/login.html",(req,res) => res.redirect("/"));
  app.get(["/team.html","/api/users"],deny);
  return deny;
};
