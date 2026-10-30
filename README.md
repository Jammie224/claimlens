# ClaimLens

A small web application for reviewing warranty claims, built with JavaScript, SQL, and Python.

## Screenshots

### Claim Dashboard

View all claims and summary counts for records that need review.

![ClaimLens dashboard showing eight claims](docs/screenshots/dashboard.png)

### Amount Review

Compare claimed amounts with item totals and see the difference.

![Amount mismatches for claims 4 and 8](docs/screenshots/amount-mismatches.png)

## About This Project

I am a Computer Programming student at Seneca Polytechnic with a business background and experience in banking and after-sales operations.

In my previous work, I worked with claim records and checked information across documents and systems. Missing invoice numbers, repeated records, and differences in amounts could require additional follow-up.

I built ClaimLens to practise applying my programming skills to this type of business problem.

## What It Does

ClaimLens displays claim records and highlights three situations for review:

- Missing invoice numbers.
- Possible duplicate claims.
- Differences between the claimed amount and the total of its items.

The dashboard helps users find records that need attention. The results still require human review.

All sample data in this project is fictional.

## Tools Used

| Part            | Technology            |
| --------------- | --------------------- |
| Web page        | HTML, CSS, JavaScript |
| Server and APIs | Node.js, Express      |
| Database        | SQLite                |
| CSV processing  | Python                |

Python reads and checks the CSV files before importing records into SQLite. The Express server reads the database, and JavaScript displays the results on the web page.

## What I Practised

- Creating related SQL tables with primary and foreign keys.
- Using SQL joins, grouping, and aggregate functions.
- Building Express routes that return JSON.
- Using `fetch()` to display API data.
- Using Python loops, dictionaries, lists, and error handling.
- Checking CSV input before writing to a database.
- Using parameterized SQL queries.
- Committing and pushing changes with Git.

I store amounts as integer cents so that the claim totals can be compared using whole numbers.

## Run the Project

### Requirements

- Node.js: developed with version 24.12.0.
- npm and Git.
- Python 3 with `sqlite3` support, available through the `python` command.

The instructions below are for Windows PowerShell.

### 1. Download and Install

```powershell
git clone https://github.com/Jammie224/claimlens.git
cd claimlens
npm ci
```

### 2. Prepare the Database

```powershell
npm run db:setup
npm run db:seed
```

### 3. Import the CSV Data

Import the claims first, then their items:

```powershell
npm run import:claims
npm run import:items
```

### 4. Start the Server

```powershell
npm start
```

Open http://localhost:8080 in your browser.

Run these commands from the project root. Press Ctrl+C to stop the server.

The database is created at `database/claimlens.db`. It is excluded from Git and can be rebuilt using the steps above.

## Sample Results

After completing all setup steps on a fresh database:

| Dashboard card    | Expected result |
| ----------------- | --------------: |
| Total claims      |               8 |
| Missing invoices  |               2 |
| Duplicate groups  |               2 |
| Amount mismatches |               2 |

For example, claims 4 and 8 each request CAD $180.00, but their items total CAD $150.00. The dashboard shows a CAD $30.00 difference for each claim.

Running the CSV imports again should add no new records. The scripts skip the 4 existing claim IDs and 8 existing item IDs.

## How the Checks Work

**Missing invoices:** Find invoice numbers that are null, empty, or contain only spaces.

**Possible duplicates:** Find groups with the same subsidiary, invoice number, and claimed amount. Missing invoice numbers are excluded. A matching group is a reason to review the records.

**Amount differences:** Compare each claimed amount with the sum of its item amounts. The difference is the claimed amount minus the item total.

## API Routes

All routes use GET and return JSON.

| Route                           | Purpose                        |
| ------------------------------- | ------------------------------ |
| `/api/claims`                   | Show all claims                |
| `/api/claims/missing-invoice`   | Find missing invoice numbers   |
| `/api/claims/duplicates`        | Find possible duplicate groups |
| `/api/claims/amount-mismatches` | Find differences in amounts    |

## Python Files

| File                            | Purpose                        |
| ------------------------------- | ------------------------------ |
| `scripts/import_claims.py`      | Check and import claim records |
| `scripts/import_claim_items.py` | Check and import claim items   |
| `data/claims.csv`               | Sample claim records           |
| `data/claim_items.csv`          | Sample claim items             |

The claim script skips records with invalid amounts or required details. It keeps claims with missing invoice numbers so that they can appear in the review results.

The item script stops before importing if any item fails its input checks. Foreign keys require new items to belong to an existing claim.

Both scripts skip existing IDs instead of updating them. Database errors roll back changes from that import transaction.

## Current Limitations

This is a local learning project.

- All amounts are treated as CAD.
- Claims without items are not included in the amount comparison.
- CSV imports are run through the terminal.
- The web page supports viewing and reviewing records; it does not edit them.
