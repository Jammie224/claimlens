const express = require("express");

const app = express();

const HTTP_PORT = process.env.PORT || 8080;

app.get("/", (req, res) => {
  res.send("<h1>ClaimLens</h1><h2>Warranty Claim Validation System</h2>");
});

app.listen(HTTP_PORT, () => {
  console.log(`Server running at http://localhost:${HTTP_PORT}`);
});
