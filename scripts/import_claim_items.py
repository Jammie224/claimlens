import sqlite3
import csv

total_items = 0
invalid_items = 0
prepared_items = []

print("ClaimLens - Item check")

with open("data/claim_items.csv", encoding="utf-8-sig", newline="") as file:
    items = csv.DictReader(file)

    for item in items:
        total_items += 1

        try:
            item_id = int(item["item_id"])
            claim_id = int(item["claim_id"])
            amount_cents = int(item["amount_cents"])
        except ValueError:
            invalid_items += 1
            print(f"Record {total_items}: IDs and amount must be integers")
            continue

        if item_id <= 0 or claim_id <= 0:
            invalid_items += 1
            print(f"Record {total_items}: IDs must be greater than zero")
            continue

        if amount_cents < 0:
            invalid_items += 1
            print(f"Item {item_id}: Amount cannot be negative")
            continue

        description = item["description"].strip()

        if description == "":
            invalid_items += 1
            print(f"Item {item_id}: Description is required")
            continue

        prepared_item = {
            "item_id": item_id,
            "claim_id": claim_id,
            "description": description,
            "amount_cents": amount_cents
        }

        prepared_items.append(prepared_item)

print()
print(f"Total items: {total_items}")
print(f"Invalid items: {invalid_items}")
print(f"Prepared items: {len(prepared_items)}")

for prepared_item in prepared_items:
    print(prepared_item)



if invalid_items > 0:
    raise SystemExit("Import stopped. Please correct the invalid items.")

connection = sqlite3.connect(
    "file:database/claimlens.db?mode=rw",
    uri=True
)

connection.execute("PRAGMA foreign_keys = ON")

inserted_count = 0
skipped_count = 0

try:
    with connection:
        for item in prepared_items:
            cursor = connection.execute("""
                INSERT INTO claim_items (
                    item_id,
                    claim_id,
                    description,
                    amount_cents
                )
                VALUES (
                    :item_id,
                    :claim_id,
                    :description,
                    :amount_cents
                )
                ON CONFLICT(item_id) DO NOTHING
            """, item)

            if cursor.rowcount == 1:
                inserted_count += 1
            else:
                skipped_count += 1

except sqlite3.Error as error:
    print(f"Import failed: {error}")
    print("Database changes from this import were rolled back.")

else:
    print()
    print("Item import completed.")
    print(f"Inserted items: {inserted_count}")
    print(f"Skipped existing item IDs: {skipped_count}")

finally:
    connection.close()