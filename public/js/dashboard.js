const loadCount = (url, elementId) => {
  const element = document.getElementById(elementId);

  element.textContent = "Loading...";

  return fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      return response.json();
    })
    .then((data) => {
      element.textContent = data.length;
    })
    .catch((error) => {
      console.error(`Unable to load ${url}:`, error);
      element.textContent = "Unavailable";
    });
};

loadCount("/api/claims", "total-claims");

loadCount("/api/claims/missing-invoice", "missing-invoice-count");

loadCount("/api/claims/duplicates", "duplicate-groups-count");

loadCount("/api/claims/amount-mismatches", "mismatch-count");

const cadFormatter = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});

const claimColumns = [
  { label: "Claim ID", key: "claim_id" },
  { label: "Subsidiary", key: "subsidiary" },
  { label: "Invoice number", key: "invoice_no" },
  { label: "Claimed amount (CAD)", key: "claimed_amount_cents", money: true },
  { label: "Submitted date", key: "submitted_date" },
];

const tableViews = {
  "/api/claims": {
    label: "All claims",
    unit: "claim(s)",
    columns: claimColumns,
  },

  "/api/claims/missing-invoice": {
    label: "Missing invoices",
    unit: "claim(s)",
    columns: claimColumns,
  },

  "/api/claims/duplicates": {
    label: "Duplicate groups",
    unit: "group(s)",
    columns: [
      { label: "Subsidiary", key: "subsidiary" },
      { label: "Invoice number", key: "invoice_no" },
      {
        label: "Claimed amount (CAD)",
        key: "claimed_amount_cents",
        money: true,
      },
      { label: "Claim count", key: "claim_count" },
    ],
  },

  "/api/claims/amount-mismatches": {
    label: "Amount mismatches",
    unit: "claim(s)",
    columns: [
      { label: "Claim ID", key: "claim_id" },
      { label: "Subsidiary", key: "subsidiary" },
      { label: "Invoice number", key: "invoice_no" },
      {
        label: "Claimed amount (CAD)",
        key: "claimed_amount_cents",
        money: true,
      },
      { label: "Item total (CAD)", key: "items_total_cents", money: true },
      { label: "Difference (CAD)", key: "difference_cents", money: true },
    ],
  },
};

const filterButtons = document.querySelectorAll(".filter-button");

const loadClaims = (url = "/api/claims") => {
  const view = tableViews[url];

  const tableHead = document.getElementById("claims-table-head");
  const tableBody = document.getElementById("claims-table-body");
  const status = document.getElementById("claims-status");

  status.textContent = `Loading ${view.label.toLowerCase()}...`;
  tableHead.replaceChildren();
  tableBody.replaceChildren();

  view.columns.forEach((column) => {
    const heading = document.createElement("th");

    heading.scope = "col";
    heading.textContent = column.label;

    if (column.money) {
      heading.classList.add("amount-cell");
    }

    tableHead.appendChild(heading);
  });

  filterButtons.forEach((button) => {
    button.disabled = true;

    const isActive = button.dataset.url === url;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  return fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      return response.json();
    })
    .then((records) => {
      records.forEach((record) => {
        const row = document.createElement("tr");

        view.columns.forEach((column) => {
          const cell = document.createElement("td");
          const value = record[column.key];

          if (column.money) {
            cell.textContent = cadFormatter.format(value / 100);
            cell.classList.add("amount-cell");
          } else if (column.key === "invoice_no") {
            cell.textContent = value?.trim() || "Missing";
          } else {
            cell.textContent = value;
          }

          row.appendChild(cell);
        });

        tableBody.appendChild(row);
      });

      status.textContent =
        records.length === 0
          ? `${view.label}: no results found.`
          : `${view.label}: ${records.length} ${view.unit}.`;
    })
    .catch((error) => {
      console.error("Unable to load claims:", error);
      status.textContent =
        "Unable to load results. Select a filter to try again.";
    })
    .finally(() => {
      filterButtons.forEach((button) => {
        button.disabled = false;
      });
    });
};

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    loadClaims(button.dataset.url);
  });
});

loadClaims();
