# ClaimLens

ClaimLens is a web app I built to review warranty claims. It helps me find missing invoice numbers, spot possible duplicates and compare the amount requested with the cost of the individual items.

I'm a Computer Programming student at Seneca Polytechnic. Before studying programming, I worked in banking and after-sales operations. Part of my work involved checking information across different documents and systems. I wanted to see how much of that checking I could do with SQL and what information I would still need to see before making a decision.

I used fictional data for all eight sample claims. All amounts are in Canadian dollars.

![ClaimLens review queue with filters for three types of issues](docs/screenshots/dashboard.png)

## Try it online

[Open ClaimLens](https://claimlens-ls7x.onrender.com)

![A sample warranty claim with a $30 difference](docs/screenshots/welcome.png)

I wanted someone to be able to try both sides of a review. Start as Alex (Admin), add a claim, then use **Switch / sign out** and choose Sam (Reviewer). Find your claim and leave a note. You can also add a sample reviewer under Team and try that account.

The public demo uses sample accounts without passwords. Each browser session gets its own temporary SQLite database. Tabs in the same browser share the selected role. Use fictional data only. **Reset demo** on the account screen restores the original eight claims. Changes also disappear after 30 minutes of inactivity or when the free server restarts.

To try this locally in PowerShell, run `$env:DEMO_MODE="true"; npm start`. After stopping it, run `Remove-Item Env:DEMO_MODE` before starting the full app.

## A few things to try

- On the home page, move the amount from $180 to $150. I used a slider so you can see how the difference changes before signing in.
- Open claim #1 and expand **Compare with #3**. I used to have to close a claim and search for the other one. Now I can compare the items and dates while keeping my review note open.
- In Analytics, click Japan. The queue shows the two claims that make up the $360 total. You can narrow the results by status or clear all filters.

![Two claims compared in the same review window](docs/screenshots/compare.png)

## Signing in locally


The first time you open ClaimLens, create an admin account. Pick a username with 3 to 32 letters, numbers, dots, underscores or hyphens. Use a password with at least 12 characters and no more than 72 bytes.

Open **Team** to add a reviewer. Both accounts can check claims and save reviews. Only the admin can see the user list and add reviewers.

I used the session and middleware ideas from my third WEB322 assignment. One thing I wanted to test was what would happen if a reviewer skipped the page and sent a request directly to the users API. Express checks the role on the server and returns 403.

I used bcryptjs to hash passwords and SQLite to store accounts in `database/users.db`. Sessions are stored in SQLite and expire after eight hours. For local runs I generate a new signing secret at startup. Restarting the local server signs everyone out, but the accounts and saved reviews are still there.

## Try reviewing claim #4

Once the app is running, select **Amount mismatch** and open **#4**. The claim is for $180, but the items add up to $150. You can also see that claim #8 has the same subsidiary, invoice number and claimed amount.

![Claim 4 showing a $30 difference and a possible match with claim 8](docs/screenshots/amount-mismatches.png)

I'd start by setting the status to **Investigating** and adding a note like “Check the $30 difference and compare the invoice with claim #8.” Save the review, refresh the page and filter by **Investigating** to find it again.

When you mark a review **Resolved**, the original warning stays visible. I wanted someone looking at the claim later to see why it was flagged in the first place.

## Managing claims

As an admin, I can add a claim from **New claim** or open a row to edit or delete it. While I enter the parts and labour costs, I can see the difference before saving. I leave invoices optional because finding missing invoice numbers is one of the reasons I built this app.

Editing a claim reopens it and keeps the last review note. Deleting a claim removes its items and current review. The **Activity** tab keeps a record of who did what and when, including earlier review notes. Both roles can see it.

I also added **Import CSV** for batches. Download the two templates from the form. Use a new positive ID for each claim and item. Amounts in the CSV files are whole cents, while the form uses dollars. The optional items file must refer to claims in the same upload. If a row fails, the whole upload rolls back. The sample files in `data/` are already loaded if you followed all the local setup steps.

## Analytics

![Status counts and claim amounts by subsidiary](docs/screenshots/analytics.png)

The sample claims add up to $1,060. The two $30 differences give a total of $60. I used absolute differences so an overstatement and an understatement won't cancel each other out. Claims without items are left out of that calculation.

## What I learned

I used ideas from three of my WEB322 assignments, including Express modules, routes with an ID parameter and forms that save data. In ClaimLens, I used JavaScript and the Fetch API to update the page when someone opens a claim or saves a review.

One question I had while designing the dashboard was what the duplicate count should mean. My SQL query found two matching groups, but there were four claims to check. I used a SQL window function so I could keep each claim in the queue and show how many records shared its details. The dashboard counts the four claims, and the API still lets me look up the two groups.

I used SQLite transactions to keep the claim, its items and its activity log together. I tried importing a file with a valid first row and an invalid date on the second row. That helped me check that a failed import leaves the queue unchanged.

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

Run `npm test` after `npm ci`. The tests use in-memory databases and load their own sample rows. They cover account setup, permissions, review updates, claim changes, CSV rollback and the cloud sign-in settings. Sign in before trying the routes below.

| Method | Route | What it does |
| --- | --- | --- |
| POST | `/api/claims` | Adds a claim and its items (admin) |
| PUT | `/api/claims/:id` | Replaces the claim details and items (admin) |
| DELETE | `/api/claims/:id` | Deletes a claim (admin) |
| POST | `/api/claims/import` | Imports CSV text in the claims and optional items fields (admin) |
| GET | `/api/history?page=1` | Shows up to 25 recent events |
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

## Running on a cloud host

I included a Dockerfile and [deployment notes](DEPLOY.md) for a single server with persistent storage. The cloud setup starts with an empty queue. GitHub Actions runs the tests and builds the image on pushes and pull requests.

## What I'd work on next

Everyone shares one queue. If two people edit a claim at the same time, the last save wins. I'd like to warn the second person when someone else has already changed the record. The activity log is a summary, so it can't restore a deleted claim.
