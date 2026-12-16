# TickerView project checklist

## 1. Workspace and project setup

- [x] Inspect the workspace and verify Node.js, npm, and Git are installed.
- [x] Initialize the local Git repository on `main`.
- [x] Create and verify the `.gitignore` rules.
- [x] Save `.gitignore` in the first local commit.
- [x] Create this project checklist.
- [x] Initialize the root npm package.
- [x] Create and register the client npm workspace.
- [x] Set up the backend folders.

## 2. Database

- [ ] Write the Supabase schema, constraints, indexes, views, and access policies.
- [ ] Apply the SQL in Supabase and verify database access.

## 3. Market data provider

- [ ] Verify free quotas, daily history, API key requirements, and display rights.
- [ ] Test a real historical price request and configure the 20 target tickers.

## 4. Data ingestion

- [ ] Implement extraction, validation, daily change calculations, and loading.
- [ ] Verify repeat runs, corrections, retries, and ingestion logs.

## 5. Express API

- [ ] Build the read endpoints with validation, filtering, sorting, and pagination.

## 6. React dashboard

- [ ] Build the dashboard layout, filters, charts, stock table, details, and CSV export.

## 7. Frontend and backend integration

- [ ] Connect the dashboard to Express and verify it displays ingested prices.

## 8. Automated refresh

- [ ] Configure and verify scheduled and manual ingestion through GitHub Actions.

## 9. Testing

- [ ] Run transformation, database, API, and dashboard checks.
- [ ] Verify the production build and provide an API request collection.

## 10. Documentation and deployment

- [ ] Document local setup, credentials, ingestion, and deployment in the README.
- [ ] Connect GitHub and Vercel, deploy the application, and verify the hosted dashboard.
