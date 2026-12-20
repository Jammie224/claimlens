const $ = selector => document.querySelector(selector);
const money = cents => new Intl.NumberFormat("en-CA", {style:"currency", currency:"CAD"}).format(cents/100);
const checks = [
  ["All claims", () => true],
  ["Missing invoice", c => c.missing],
  ["Possible duplicate", c => c.matches > 1],
  ["Amount mismatch", c => c.difference]
];
let claims = [], active = 0, selected;
const dialog = $("dialog"), form = $("form");
function add(parent, tag, text, style = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = style;
  parent.append(node);
  return node;
}
async function api(path = "", options) {
  const response = await fetch("/api/reviews" + path, options);
  if (response.status === 401) location.replace("/login.html");
  const data = await response.json();
  if (!response.ok) throw Error(data.message);
  return data;
}
function render(message = "") {
  $("#progress").textContent = claims.filter(c => c.status === "Resolved").length + " of " + claims.length + " resolved";
  $("#cards").replaceChildren();
  checks.forEach(([name, test], i) => {
    const button = add($("#cards"), "button", name, "flag" + i);
    button.setAttribute("aria-pressed", active === i);
    add(button, "strong", claims.filter(test).length);
    button.onclick = () => {
      active = i;
      render();
      $("#cards").children[i].focus();
    };
  });
  const term = $("#search").value.trim().toLowerCase();
  const status = $("#filter").value;
  const rows = claims.filter(c => checks[active][1](c) && (!status || c.status === status)
    && [ "#" + c.claim_id, c.invoice_no || "", c.subsidiary ].some(v => v.toLowerCase().includes(term)));
  $("tbody").replaceChildren();
  for (const c of rows) {
    const row = add($("tbody"), "tr", "");
    add(add(row,"td",""), "button", "#" + c.claim_id);
    row.onclick = () => openReview(c);
    for (const value of [c.submitted_date,c.subsidiary,c.invoice_no || "—",money(c.claimed_amount_cents)])
      add(row,"td",value);
    const cell = add(row,"td","");
    checks.forEach(([name,test],i) => {
      if (i && test(c)) add(cell,"span",name,"flag"+i);
    });
    if (!cell.childElementCount) cell.textContent = "Clear";
    add(add(row,"td",""), "b", c.status, c.status);
  }
  $("footer").textContent = message + (rows.length ? rows.length + " claims shown" : "No matches. Try another search or filter.");
}
function pair(name, value) {
  const line = add($("#details"),"div",name,"line");
  add(line,"b",value);
}
async function openReview(c) {
  selected = c;
  $("#edit").disabled = true;
  $("#title").textContent = "Claim #" + c.claim_id;
  $("#details").textContent = "Loading…";
  form.elements.status.value = c.status;
  form.elements.note.value = c.note;
  $('[role="alert"]').textContent = "";
  $(".save").disabled = true;
  dialog.showModal();
  try {
    const items = await api("/"+c.claim_id+"/items");
    if (selected !== c) return;
    $("#details").replaceChildren();
    $("#edit").disabled = false;
    $("#edit").onclick = () => editClaim(c,items);
    pair(c.subsidiary, c.missing ? "Missing invoice" : c.invoice_no);
    if (c.matches > 1) pair("Possible duplicate", claims.filter(x => x !== c && x.invoice_no === c.invoice_no &&
      x.subsidiary === c.subsidiary && x.claimed_amount_cents === c.claimed_amount_cents).map(x=>"#"+x.claim_id).join(", "));
    for (const item of items) pair(item.description,money(item.amount_cents));
    pair("Item total",items.length ? money(c.total) : "No items");
    pair("Claimed",money(c.claimed_amount_cents));
    pair("Difference",items.length ? money(c.difference) : "Unavailable");
    $(".save").disabled = false;
  } catch (error) {
    if (selected === c) $("#details").textContent = error.message;
  }
}
form.onsubmit = async event => {
  event.preventDefault();
  const c = selected;
  $("#edit").disabled = $("#delete").disabled = $("#close").disabled = true;
  $(".save").disabled = true;
  try {
    const saved = await api("/"+c.claim_id, {method:"PUT", headers:{"Content-Type":"application/json"},
      body:JSON.stringify(Object.fromEntries(new FormData(form)))});
    Object.assign(c,saved);
    dialog.close();
    render("Saved #"+c.claim_id+" · ");
  } catch(error) {
    $('[role="alert"]').textContent = error.message;
  } finally {
    $("#edit").disabled = $("#delete").disabled = $("#close").disabled = false;
    $(".save").disabled = false;
  }
};
dialog.oncancel = event => {
  if ($("#close").disabled) event.preventDefault();
};
$("#close").onclick = () => dialog.close();
$("#search").oninput = $("#filter").onchange = () => render();
api().then(data => { claims = data; render(); }).catch(error => {
  $("footer").textContent = error.message + " Reload to retry.";
});
