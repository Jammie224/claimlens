CREATE TABLE IF NOT EXISTS claims (
    claim_id INTEGER PRIMARY KEY,
    subsidiary TEXT NOT NULL,
    invoice_no TEXT,
    claimed_amount_cents INTEGER NOT NULL
        CHECK (claimed_amount_cents >= 0),
    submitted_date TEXT NOT NULL
) STRICT;