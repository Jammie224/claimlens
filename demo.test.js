const {test} = require("node:test");
const assert = require("node:assert/strict");
process.env.NODE_ENV = "production";
process.env.DEMO_MODE = "true";

test("public demo only serves fictional data and blocks writes", async t => {
  const server = require("./server").listen(0,"127.0.0.1");
  await require("node:events").once(server,"listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:"+server.address().port;
  assert.equal((await fetch(base+"/")).status,200);
  const queue = await (await fetch(base+"/api/reviews")).json();
  assert.equal(queue.length,8);
  assert.equal(queue.filter(c=>c.difference).length,2);
  assert.equal((await fetch(base+"/api/users")).status,403);
  for (const [path, method] of [["setup","POST"],["claims/1","DELETE"],["reviews/2","PUT"]]) {
    assert.equal((await fetch(base+"/api/"+path,{method})).status,403);
  }
});
