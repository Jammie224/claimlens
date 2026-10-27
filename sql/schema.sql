CREATE TABLE IF NOT EXISTS claims (
    claim_id INTEGER PRIMARY KEY,
    subsidiary TEXT NOT NULL,
    invoice_no TEXT,
    claimed_amount_cents INTEGER NOT NULL
        CHECK (claimed_amount_cents >= 0),
    submitted_date TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS claim_items (
    item_id INTEGER PRIMARY KEY,
    claim_id INTEGER NOT NULL,
    description TEXT NOT NULL,
    amount_cents INTEGER NOT NULL
        CHECK (amount_cents >= 0),
    FOREIGN KEY (claim_id) REFERENCES claims(claim_id)
) STRICT;