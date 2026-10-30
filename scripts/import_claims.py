import sqlite3
import csv
from datetime import datetime

total_claims = 0
missing_invoices = 0
invalid_amounts = 0
invalid_details = 0
prepared_claims = []

print("ClaimLens - Data check")

with open("data/claims.csv", encoding="utf-8-sig", newline="") as file:
    claims = csv.DictReader(file)

    for claim in claims:
        total_claims += 1

        claim_id = claim["claim_id"]
        invoice_no = claim["invoice_no"].strip()

        if invoice_no == "":
            missing_invoices += 1
            print(f"Claim {claim_id}: Missing invoice number")
        else:
            print(f"Claim {claim_id}: Invoice number provided")

        amount_text = claim["claimed_amount_cents"].strip()

        try:
            amount_cents = int(amount_text)
        except ValueError:
            invalid_amounts += 1
            print(f"Claim {claim_id}: Amount must be an integer")
            continue

        if amount_cents < 0:
            invalid_amounts += 1
            print(f"Claim {claim_id}: Amount cannot be negative")
            continue

        print(f"Claim {claim_id}: CAD ${amount_cents / 100:.2f}")
        try:
            claim_id = int(claim_id)
        except ValueError:
            invalid_details += 1
            print("Claim ID must be an integer")
            continue

        if claim_id <= 0:
            invalid_details += 1
            print("Claim ID must be greater than zero")
            continue

        subsidiary = claim["subsidiary"].strip()

        if subsidiary == "":
            invalid_details += 1
            print(f"Claim {claim_id}: Subsidiary is required")
            continue

        submitted_date = claim["submitted_date"].strip()

        try:
            parsed_date = datetime.strptime(submitted_date, "%Y-%m-%d")
        except ValueError:
            invalid_details += 1
            print(f"Claim {claim_id}: Use a valid date in YYYY-MM-DD format")
            continue

        submitted_date = parsed_date.date().isoformat()
        prepared_claim = {
            "claim_id": claim_id,
            "subsidiary": subsidiary,
            "invoice_no": invoice_no,
            "claimed_amount_cents": amount_cents,
            "submitted_date": submitted_date
        }

        prepared_claims.append(prepared_claim)

print()
print(f"Total claims: {total_claims}")
print(f"Missing invoices: {missing_invoices}")
print(f"Invalid amounts: {invalid_amounts}")
print(f"Invalid details: {invalid_details}")
print(f"Prepared records: {len(prepared_claims)}")

print()
print("Prepared records:")

for prepared_claim in prepared_claims:
    print(prepared_claim)


connection = sqlite3.connect(
    "file:database/claimlens.db?mode=rw",
    uri=True
)

connection.execute("PRAGMA foreign_keys = ON")

inserted_count = 0
skipped_count = 0

try:
    with connection:
        for claim in prepared_claims:
            cursor = connection.execute("""
                INSERT INTO claims (
                    claim_id,
                    subsidiary,
                    invoice_no,
                    claimed_amount_cents,
                    submitted_date
                )
                VALUES (
                    :claim_id,
                    :subsidiary,
                    :invoice_no,
                    :claimed_amount_cents,
                    :submitted_date
                )
                ON CONFLICT(claim_id) DO NOTHING
            """, claim)

            if cursor.rowcount == 1:
                inserted_count += 1
            else:
                skipped_count += 1

except sqlite3.Error as error:
    print(f"Import failed: {error}")
    print("Database changes from this import were rolled back.")

else:
    print()
    print("Import completed.")
    print(f"Inserted claims: {inserted_count}")
    print(f"Skipped existing claim IDs: {skipped_count}")

finally:
    connection.close()