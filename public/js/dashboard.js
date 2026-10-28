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

const loadClaims = () => {
  const tableBody = document.getElementById("claims-table-body");
  const status = document.getElementById("claims-status");

  status.textContent = "Loading claims...";

  return fetch("/api/claims")
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      return response.json();
    })
    .then((claims) => {
      tableBody.replaceChildren();

      claims.forEach((claim) => {
        const row = document.createElement("tr");

        const values = [
          claim.claim_id,
          claim.subsidiary,
          claim.invoice_no?.trim() || "Missing",
          cadFormatter.format(claim.claimed_amount_cents / 100),
          claim.submitted_date,
        ];

        values.forEach((value) => {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        });

        tableBody.appendChild(row);
      });

      status.textContent =
        claims.length === 0
          ? "No claims found."
          : `Showing ${claims.length} claims.`;
    })
    .catch((error) => {
      console.error("Unable to load claims:", error);
      status.textContent =
        "Unable to load claims. Please refresh the page to try again.";
    });
};

loadClaims();
