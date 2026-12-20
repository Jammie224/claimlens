process.env.CLAIM_DB = ":memory:";
process.env.USER_DB = ":memory:";
process.env.REVIEW_DB = ":memory:";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const app = require("./server");
const fs = require("node:fs");
require("./db").exec(fs.readFileSync("sql/seed.sql","utf8"));

test("review lifecycle on prepared sample database", async t => {
  const server = app.listen(0,"127.0.0.1");
  await require("node:events").once(server,"listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  let cookie = "";
  const get = path => fetch(base+"/api/"+path, {headers:{cookie}});
  const post = (path, data, method="POST") => fetch(base+"/api/"+path, {
    method, headers:{"Content-Type":"application/json",cookie},
    body: JSON.stringify(data)
  });
  const admin = {username:"admin",password:"example test password"};
  const reviewer = {...admin,username:"sam",role:"Admin"};
  assert.equal((await get("claims")).status,401);
  assert.equal((await get("reviews")).status,401);
  assert.equal((await post("users",reviewer)).status,401);
  assert.equal((await post("setup",{...admin,password:"abc"})).status,400);
  assert.equal((await post("setup",admin)).status,201);
  assert.equal((await post("setup",reviewer)).status,409);
  assert.equal((await post("login",{...admin,password:"bad"})).status,401);
  const login = await post("login",admin);
  assert.equal(login.status,200);
  cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await post("users",reviewer)).status,201);
  assert.equal((await post("users",reviewer)).status,409);
  assert.deepEqual(await (await get("users")).json(),[
    {username:"admin",role:"Admin"}, {username:"sam",role:"Reviewer"}
  ]);
  const upload = {claims:fs.readFileSync("data/claims.csv","utf8"), items:fs.readFileSync("data/claim_items.csv","utf8")};
  assert.equal((await post("claims/import",upload)).status,201);
  assert.equal((await post("claims/import",upload)).status,409);
  const bad = upload.claims.split("\n")[0]+"\n10,Canada,X,20,2026-01-01\n11,Canada,X,40,2026-02-30";
  assert.equal((await post("claims/import",{claims:bad})).status,400);
  assert.equal((await (await get("claims")).json()).length,8);
  const claim = {subsidiary:"Canada",invoice_no:"",claimed_amount_cents:2400,
    submitted_date:"2026-01-01",items:[{description:"Labour",amount_cents:1000}]};
  assert.equal((await post("claims",{...claim,claimed_amount_cents:-1})).status,400);
  assert.equal((await post("claims",claim)).status,201);
  assert.equal((await post("reviews/9",{status:"Resolved",note:"OK"},"PUT")).status,200);
  assert.equal((await post("claims/9",{...claim,claimed_amount_cents:1000},"PUT")).status,200);
  const edited = (await (await get("reviews")).json()).find(row=>row.claim_id===9);
  assert.equal(edited.status,"Open");
  assert.equal(edited.difference,0);
  assert.equal(edited.note,"OK");
  assert.equal((await post("claims/9",{},"DELETE")).status,204);
  assert.equal((await get("reviews/9/items")).status,404);
  assert.equal((await post("claims/9",{},"DELETE")).status,404);
  const history = await (await get("history")).json();
  assert.deepEqual(history.slice(0,4).map(row=>row.action),["Deleted","Edited","Resolved","Created"]);
  assert.equal((await post("logout",{})).status,204);
  assert.equal((await get("reviews")).status,401);
  const second = await post("login",reviewer);
  cookie = second.headers.get("set-cookie").split(";")[0];
  assert.equal((await get("users")).status,403);
  assert.equal((await post("users",admin)).status,403);
  assert.equal((await fetch(base+"/team.html",{headers:{cookie}})).status,403);
  assert.equal((await post("claims",claim)).status,403);
  assert.equal((await post("claims/import",upload)).status,403);
  assert.equal((await post("claims/4",claim,"PUT")).status,403);
  assert.equal((await post("claims/4",{},"DELETE")).status,403);
  const put = body => fetch("http://127.0.0.1:"+server.address().port+"/api/reviews/4", {
    method:"PUT",headers:{cookie,"Content-Type":"application/json"},body:JSON.stringify(body)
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
