INSERT INTO claims (
    claim_id,
    subsidiary,
    invoice_no,
    claimed_amount_cents,
    submitted_date
)
VALUES
    (1, 'Canada', 'INV-001', 15000, '2026-10-26'),
    (2, 'Taiwan', NULL,       8000, '2026-10-26'),
    (3, 'Canada', 'INV-001', 15000, '2026-10-26'),
    (4, 'Japan',  'INV-003', 18000, '2026-10-26')
ON CONFLICT(claim_id) DO NOTHING;

INSERT INTO claim_items (
    item_id,
    claim_id,
    description,
    amount_cents
)
VALUES
    (1, 1, 'Parts',  10000),
    (2, 1, 'Labour',  5000),
    (3, 2, 'Parts',   5000),
    (4, 2, 'Labour',  3000),
    (5, 3, 'Parts',  10000),
    (6, 3, 'Labour',  5000),
    (7, 4, 'Parts',  10000),
    (8, 4, 'Labour',  5000)
ON CONFLICT(item_id) DO NOTHING;