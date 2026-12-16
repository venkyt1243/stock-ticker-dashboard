# TickerView

TickerView is a read-only stock analytics dashboard for 20 configured US equities. Tiingo supplies daily EOD prices, a Python pipeline validates and loads them into Supabase, an Express API reads the data, and a React/Vite dashboard presents the results.

## Architecture

`Tiingo → pipeline/ → Supabase → server/ → client/`

- `pipeline/` extracts, validates, transforms, and upserts market data.
- `database/schema.sql` defines tables, constraints, views, indexes, and RLS policies.
- `server/` exposes read-only JSON endpoints.
- `client/` contains the dashboard.

## Requirements

- Node.js 20+
- Python 3.11+
- A Supabase project
- A Tiingo API token

## Configuration

Copy `.env.example` to `.env` and fill in:

```text
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
TIINGO_API_KEY=<tiingo-token>
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

Apply `database/schema.sql` in Supabase before running ingestion. Never commit `.env` or expose the service-role key to the browser.

## Local development

Install JavaScript dependencies:

```text
npm install
```

Install pipeline dependencies:

```text
python -m pip install -r pipeline/requirements.txt
```

Run the API and dashboard in separate terminals:

```text
npm run dev:server
npm run dev:client
```

The dashboard is available at `http://localhost:5173`; the API is available at `http://localhost:5000`.

## Ingestion

Run all configured tickers for the last 90 calendar days:

```text
python -m pipeline.ingest
```

Useful options:

```text
python -m pipeline.ingest --days 7
python -m pipeline.ingest --start-date 2026-01-01 --end-date 2026-01-31
python -m pipeline.ingest --symbols AAPL,MSFT
```

The pipeline is idempotent for a `(ticker_id, trading_date)` pair and records each run in `ingestion_logs`.

## API

- `GET /api/health`
- `GET /api/tickers`
- `GET /api/stocks/latest`
- `GET /api/stocks/summary`
- `GET /api/stocks/:symbol/history`

See `docs/api.http` for example requests.

## Tests and build

```text
npm test
npm run build
npm run test:pipeline
```

`pipeline/test_tiingo.py` performs a live provider check and requires a valid Tiingo token; it is not part of the offline unit-test suite.

## Automated refresh

`.github/workflows/ingest.yml` supports weekday scheduled runs and manual dispatch. Configure these GitHub repository secrets before enabling it:

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `TIINGO_API_KEY`.
