const {test} = require("node:test");
const assert = require("node:assert/strict");
const {randomBytes} = require("node:crypto");
process.env.USER_DB = process.env.REVIEW_DB = process.env.CLAIM_DB = ":memory:";
process.env.NODE_ENV = "production";
process.env.SETUP_KEY = randomBytes(32).toString("hex");
process.env.SESSION_SECRET = randomBytes(32).toString("hex");

test("cloud setup needs a key and returns a secure session behind the proxy", async t => {
  const server = require("./server").listen(0,"127.0.0.1");
  await require("node:events").once(server,"listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:"+server.address().port;
  const credentials = {username:"owner",password:randomBytes(16).toString("hex")};
  const post = (path,body) => fetch(base+"/api/"+path,{
    method:"POST", headers:{"Content-Type":"application/json","X-Forwarded-Proto":"https"},
    body:JSON.stringify(body)
  });
  assert.equal((await fetch(base+"/health")).status,200);
  assert.equal((await post("setup",credentials)).status,403);
  assert.equal((await post("setup",{...credentials,setupKey:process.env.SETUP_KEY})).status,201);
  const response = await post("login",credentials);
  assert.equal(response.status,200);
  assert.match(response.headers.get("set-cookie"),/; Secure/);
  assert.equal((await fetch(base+"/api/claims",{headers:{
    cookie:response.headers.get("set-cookie").split(";")[0]
  }})).status,200);
});
