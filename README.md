# ClaimLens

ClaimLens is a web app I built to review warranty claims. It helps me find missing invoice numbers, spot possible duplicates and compare the amount requested with the cost of the individual items.

I'm a Computer Programming student at Seneca Polytechnic. Before studying programming, I worked in banking and after-sales operations. Part of my work involved checking information across different documents and systems. I wanted to see how much of that checking I could do with SQL and what information I would still need to see before making a decision.

I used fictional data for all eight sample claims. All amounts are in Canadian dollars.

![ClaimLens review queue with filters for three types of issues](docs/screenshots/dashboard.png)

## Try reviewing claim #4

Once the app is running, select **Amount mismatch** and open **#4**. The claim is for $180, but the items add up to $150. You can also see that claim #8 has the same subsidiary, invoice number and claimed amount.

![Claim 4 showing a $30 difference and a possible match with claim 8](docs/screenshots/amount-mismatches.png)

I'd start by setting the status to **Investigating** and adding a note like “Check the $30 difference and compare the invoice with claim #8.” Save the review, refresh the page and filter by **Investigating** to find it again.

When you mark a review **Resolved**, the original warning stays visible. I wanted someone looking at the claim later to see why it was flagged in the first place.

## What I learned

I used ideas from three of my WEB322 assignments, including Express modules, routes with an ID parameter and forms that save data. In ClaimLens, I used JavaScript and the Fetch API to update the page when someone opens a claim or saves a review.

One question I had while designing the dashboard was what the duplicate count should mean. My SQL query found two matching groups, but there were four claims to check. I used a SQL window function so I could keep each claim in the queue and show how many records shared its details. The dashboard counts the four claims, and the API still lets me look up the two groups.

I also kept the imported claims and the review notes in separate SQLite files. The Express app opens `database/claimlens.db` in read-only mode and saves the latest status and note in `database/reviews.db`. That lets me practise writing updates without changing the original claim amounts.

## Run it locally

I used Node.js 24.12.0, npm, Git and Python 3 with SQLite support. These commands are for PowerShell. The import scripts use the `python` command.

```powershell
git clone https://github.com/Jammie224/claimlens.git
cd claimlens
npm ci
npm run db:setup
npm run db:seed
npm run import:claims
npm run import:items
npm start
```

Open [ClaimLens](http://127.0.0.1:8080). Press Ctrl+C to stop the server.

The sample data should give you eight claims, two missing invoices, four possible duplicate claims and two amount mismatches. A claim can appear under more than one filter. Claims without items are skipped in the amount comparison.

## Test the API

Run `npm test` after loading the sample data. The integration test checks the sample results, invalid IDs, missing claims, form validation and saved updates. It uses an in-memory database for reviews so it leaves your notes alone.

| Method | Route | What it does |
| --- | --- | --- |
| GET | `/api/reviews` | Lists claims with their checks and review status |
| GET | `/api/reviews/:id/items` | Shows the individual costs for one claim |
| PUT | `/api/reviews/:id` | Saves a status and note |
| GET | `/api/claims` | Lists the original claims |
| GET | `/api/claims/missing-invoice` | Finds missing or blank invoice numbers |
| GET | `/api/claims/duplicates` | Groups claims by subsidiary, invoice number and amount |
| GET | `/api/claims/amount-mismatches` | Compares claimed amounts with item totals |

For example, send this JSON body to `PUT /api/reviews/4` with `Content-Type: application/json`.

```json
{
  "status": "Investigating",
  "note": "Check the $30 difference and compare the invoice with claim #8."
}
```

The status can be `Open`, `Investigating` or `Resolved`. Notes can be up to 500 characters long.

## What I'd work on next

Right now the app runs locally for one person. It only keeps the most recent review. I'd like to add sign-in and a review history so a second reviewer could see who changed a status and why.

Reviews are linked by claim ID. If you switch to another dataset that reuses IDs, set `REVIEW_DB` to a new SQLite file before starting the server so old notes don't appear on unrelated claims.
