const editor = $("#editor");
const fields = $("#claimForm").elements;
let editingId;
let page = 1;

async function request(path, method = "GET", data) {
  const response = await fetch("/api/" + path, {
    method, headers: {"Content-Type":"application/json"}, body: JSON.stringify(data)
  });
  if (response.status === 401) location.replace("/login.html");
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) throw Error(result.message);
  return result;
}

function asCents(input) {
  return Math.round(Number(input.value) * 100);
}

function updateTotal() {
  const total = Array.from($("#items").children)
    .reduce((sum,row) => sum + asCents(row.children[1]),0);
  $("#sum").textContent = $("#items").children.length
    ? "Items " + money(total) + " · Difference " + money(asCents(fields.amount) - total)
    : "No items to compare yet.";
}

function addItem(item) {
  const row = add($("#items"),"div","","item");
  row.innerHTML = `<input aria-label="Description" placeholder="Description" required maxlength="120">
    <input aria-label="Item cost in CAD" placeholder="CAD" type="number" min="0" max="9999999.99" step="0.01" required>
    <button type="button" aria-label="Remove item">×</button>`;
  if (item) {
    row.children[0].value = item.description;
    row.children[1].value = (item.amount_cents/100).toFixed(2);
  }
  row.lastElementChild.onclick = () => {
    row.remove();
    updateTotal();
  };
  updateTotal();
}

function editClaim(claim, items = []) {
  dialog.close();
  editingId = claim?.claim_id;
  $("#claimForm").reset();
  $("#editorTitle").textContent = claim ? "Edit #" + editingId : "New claim";
  $("#reopen").hidden = !claim;
  fields.subsidiary.value = claim?.subsidiary || "";
  fields.invoice.value = claim?.invoice_no || "";
  fields.amount.value = claim ? (claim.claimed_amount_cents/100).toFixed(2) : "";
  fields.date.value = claim?.submitted_date || new Date().toLocaleDateString("sv-SE");
  $("#items").replaceChildren();
  items.forEach(addItem);
  updateTotal();
  editor.querySelector('[role="alert"]').textContent = "";
  editor.showModal();
}

$("#create").onclick = () => editClaim();
$("#addItem").onclick = () => addItem();
$("#claimForm").oninput = updateTotal;
$("#import").onclick = () => {
  $("#csvForm").reset();
  $('#upload [role="alert"]').textContent = "";
  $("#upload").showModal();
};
document.querySelectorAll("[data-close]").forEach(button => {
  button.onclick = () => button.closest("dialog").close();
});

async function saveChange(modal, work) {
  const buttons = modal.querySelectorAll("button:enabled");
  const alert = modal.querySelector('[role="alert"]');
  const block = event => event.preventDefault();
  modal.addEventListener("cancel",block);
  buttons.forEach(button => button.disabled = true);
  alert.textContent = "";
  try {
    const message = await work();
    modal.close();
    active = 0;
    $("#search").value = $("#region").value = $("#filter").value = "";
    try {
      claims = await api();
      render(message + " · ");
    } catch {
      $("footer").textContent = message + ". Reload to refresh the list.";
    }
  } catch (error) {
    alert.textContent = error.message;
  } finally {
    buttons.forEach(button => button.disabled = false);
    modal.removeEventListener("cancel",block);
  }
}

$("#claimForm").onsubmit = event => {
  event.preventDefault();
  saveChange(editor, async () => {
    const data = {
      subsidiary: fields.subsidiary.value, invoice_no: fields.invoice.value,
      submitted_date: fields.date.value, claimed_amount_cents: asCents(fields.amount),
      items: Array.from($("#items").children, row => ({
        description: row.children[0].value, amount_cents: asCents(row.children[1])
      }))
    };
    const saved = await request(editingId ? "claims/"+editingId : "claims", editingId ? "PUT" : "POST", data);
    return "Saved #" + saved.claim_id;
  });
};

$("#delete").onclick = () => {
  const key = selected.claim_id;
  if (!confirm("Delete claim #" + key + ", its items and current review? Activity history will remain.")) return;
  saveChange(dialog, async () => {
    await request("claims/"+key,"DELETE",{});
    return "Deleted #" + key;
  });
};

$("#csvForm").onsubmit = event => {
  event.preventDefault();
  const files = event.currentTarget.elements;
  saveChange($("#upload"), async () => {
    const data = {claims:await files.claims.files[0].text(),items:await files.items.files[0]?.text()};
    const result = await request("claims/import","POST",data);
    return "Imported " + result.count;
  });
};

function chart(container, values, format, filter) {
  container.replaceChildren();
  const max = Math.max(1,...values.values());
  for (const [name,value] of values) {
    const button = add(container,"button","","chartRow");
    button.setAttribute("aria-label","View claims for " + name + ", " + format(value));
    button.onclick = () => {
      active = 0;
      $("#search").value = $("#filter").value = $("#region").value = "";
      $(filter).value = name;
      showPage("queue");
      render();
      $(filter).focus();
    };
    const line = add(button,"span",name,"line");
    add(line,"b",format(value));
    const bar = add(button,"meter","");
    bar.setAttribute("aria-label",name);
    bar.max = max;
    bar.value = value;
  }
}

function analytics() {
  const regions = new Map();
  const statuses = new Map([["Open",0],["Investigating",0],["Resolved",0]]);
  let total = 0, gap = 0;
  for (const c of claims) {
    regions.set(c.subsidiary,(regions.get(c.subsidiary)||0)+c.claimed_amount_cents);
    statuses.set(c.status,statuses.get(c.status)+1);
    total += c.claimed_amount_cents;
    gap += Math.abs(c.difference || 0);
  }
  $("#metrics").replaceChildren();
  for (const [name,value] of [["Total claimed",money(total)],["Absolute differences",money(gap)],
    ["Awaiting resolution",claims.length-statuses.get("Resolved")]]) {
    add(add($("#metrics"),"article",name),"strong",value);
  }
  chart($("#statuses"),statuses,String,"#filter");
  chart($("#regions"),new Map([...regions].sort((a,b)=>b[1]-a[1])),money,"#region");
}

async function historyPage(number) {
  $("#prev").disabled = $("#next").disabled = true;
  try {
    const rows = await request("history?page="+number);
    page = number;
    $("#events").textContent = rows.length ? "" : "No more activity.";
    for (const row of rows) {
      const entry = add($("#events"),"div","","entry");
      add(entry,"b","#"+row.claim_id+" · "+row.action+" · "+row.username);
      add(entry,"p",row.details);
      add(entry,"small",new Date(row.created_at.replace(" ","T")+"Z").toLocaleString());
    }
    $("#next").disabled = rows.length < 25;
  } catch (error) {
    $("#events").textContent = error.message;
  }
  $("#prev").disabled = page === 1;
}
$("#prev").onclick = () => historyPage(page-1);
$("#next").onclick = () => historyPage(page+1);

const tabs = document.querySelectorAll("[data-page]");
function showPage(name) {
  tabs.forEach(button => {
    button.setAttribute("aria-pressed",button.dataset.page === name);
    $("#"+button.dataset.page).hidden = button.dataset.page !== name;
  });
}
tabs.forEach(tab => tab.onclick = async () => {
  showPage(tab.dataset.page);
  if (tab.dataset.page === "history") return historyPage(1);
  try {
    claims = await api();
    render();
    analytics();
  } catch (error) {
    alert(error.message);
  }
});
