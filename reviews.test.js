process.env.REVIEW_DB = ":memory:";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const app = require("./server");

test("review lifecycle on prepared sample database", async t => {
  const server = app.listen(0,"127.0.0.1");
  await require("node:events").once(server,"listening");
  t.after(() => server.close());
  const get = path => fetch("http://127.0.0.1:"+server.address().port+"/api/"+path);
  const put = body => fetch("http://127.0.0.1:"+server.address().port+"/api/reviews/4", {
    method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)
  });
  const queue = async () => (await get("reviews")).json();
  const rows = await queue();
  assert.equal(rows.filter(c=>c.missing).length,2);
  assert.equal(rows.filter(c=>c.matches>1).length,4);
  assert.equal(rows.find(c=>c.claim_id===4).difference,3000);
  assert.equal((await get("reviews/bad/items")).status,400);
  assert.equal((await get("reviews/99999/items")).status,404);
  assert.equal((await put({status:"Bad",note:""})).status,400);
  assert.equal((await put({status:"Open",note:"x".repeat(501)})).status,400);
  for(const status of ["Investigating","Resolved"]) {
    assert.equal((await put({status,note:" checked "})).status,200);
    const row = (await queue()).find(c=>c.claim_id===4);
    assert.equal(row.status,status);
    assert.equal(row.note,"checked");
  }
});
