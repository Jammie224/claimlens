const {test} = require("node:test");
const assert = require("node:assert/strict");
process.env.DEMO_MODE = "true";

test("each demo has its own claims, reviewers and history", async t => {
  const server = require("./server").listen(0,"127.0.0.1");
  await require("node:events").once(server,"listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:"+server.address().port+"/api/";
  function visitor() {
    let cookie = "";
    return async (url, method="GET", body={}) => {
      const response = await fetch(base+url,{method,
        headers:{cookie,"Content-Type":"application/json"},
        body:method==="GET" ? undefined : JSON.stringify(body)});
      if (response.headers.has("set-cookie")) cookie = response.headers.get("set-cookie").split(";")[0];
      return response;
    };
  }
  const a = visitor(), b = visitor();
  assert.equal((await a("claims")).status,401);
  assert.equal((await a("demo","POST",{username:"Alex"})).status,200);
  assert.equal((await b("demo","POST",{username:"Sam"})).status,200);
  assert.equal((await a("claims/1","DELETE")).status,204);
  assert.equal((await b("claims/1","DELETE")).status,403);
  assert.equal((await (await b("claims")).json()).length,8);
  assert.equal((await (await a("claims")).json()).length,7);
  assert.equal((await a("users","POST",{username:"Kim"})).status,201);
  assert.equal((await b("demo","POST",{username:"Kim"})).status,400);
  await a("logout","POST");
  assert.equal((await a("reviews")).status,401);
  await a("demo","POST",{username:"Kim"});
  assert.equal((await a("users")).status,403);
  assert.equal((await a("reviews/4","PUT",{status:"Resolved",note:"OK"})).status,200);
  assert.equal((await (await a("history")).json())[0].username,"Kim");
  assert.equal((await (await b("history")).json()).length,0);
  await a("reset","POST");
  await a("demo","POST",{username:"Sam"});
  assert.equal((await (await a("claims")).json()).length,8);
});
