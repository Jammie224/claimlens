const express = require("express");
const path = require("path");
const demo = process.env.DEMO_MODE === "true";

const app = express();

const HTTP_PORT = process.env.PORT || 8080;
app.get("/health", (req, res) => res.json({ok:true}));
if (demo) {
  require("./demo")(app);
} else {
  const db = require("./db")();
  app.locals.db = db;
  require("./routes")(app, db, require("./auth")(app));
}
app.use(express.static(path.join(__dirname, "public")));

app.use("/api", (req, res) => res.status(404).json({message: "Route not found."}));
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 413) return res.status(413).json({message:"Upload too large. Try a smaller batch."});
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
