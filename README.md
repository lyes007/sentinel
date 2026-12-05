# Sentinel Dashboard

Public, read-only dashboard for **Sentinel**, a real-time web threat detection platform. It shows
the traffic of the MiniShop demo store as classified by the Sentinel ML model: live requests,
predictions, alerts, analytics, model metrics and system health.

```
MiniShop (Vercel) ──signed event──▶ Sentinel API (Railway) ──▶ Supabase ──Realtime──▶ this dashboard
```

| Page | What it shows |
|---|---|
| `/` Overview | Totals, anomaly rate, traffic chart, risk split, recent alerts, latest requests, top routes |
| `/live` | Request stream pushed over Supabase Realtime (pause, anomalous-only, load older) |
| `/threats` | Alerts with filters, suspected attack families |
| `/explorer` | Search all stored requests (method, label, risk, family, status, path, time), CSV export |
| `/analytics` | Volume and anomaly-rate trends, distributions, most requested and most targeted paths |
| `/model` | Active model, thresholds, evaluation metrics, confusion matrix, limitations, features |
| `/status` | Live checks: API liveness and readiness, database round trip, Realtime, data freshness, model registry |

Click any request row to see its prediction, score against the threshold, and the 20 model features.

Screenshots of the deployed dashboard: [`docs/screenshots/`](docs/screenshots/).

## Security model

- The browser uses the Supabase **publishable (anon) key** only. The database lets that role
  `SELECT` the dashboard views and call `dashboard_analytics()`; every write is revoked
  (`sentinel modeling/database/03_policies.sql`). The service-role key is never used here.
- Request paths and queries are attacker-controlled. They are rendered as text, never as HTML.
  CSV exports neutralise spreadsheet formulas.
- The `/status` page reaches the API through three same-origin rewrites (`/health`,
  `/health/ready`, `/api/v1/model/info`). The ingestion endpoint is not forwarded.
- Response headers include a Content-Security-Policy (connections only to this origin and the
  Supabase project), `X-Frame-Options: DENY`, `nosniff` and a strict referrer policy.

## Configuration

Copy `.env.example` to `.env.local`:

| Variable | Exposure | Value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser | `https://<project>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser | Supabase publishable / anon key (read-only by RLS) |
| `SENTINEL_API_URL` | server only | Sentinel API base URL (`https://…`), used by `/status` |

All three are read at build time: redeploy after changing them.

## Development

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build
```

Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4, Recharts 3, supabase-js 2.

## Deployment (Vercel)

Import `github.com/lyes007/sentinel`, set the three variables above for Production, deploy.
`vercel.json` pins the framework preset to Next.js.

## Design notes

- Chart colors were validated for the dark panel surface (`#0F140F`) with a palette validator.
  Normal is green `#63AD58` and anomalous is violet `#9887EF`, which stay distinct for
  colorblind viewers. Red vs green failed that check.
- Risk levels use status colors, always with an icon and a label (✓ low, ! medium, ✕ high).
- Every chart has a Table view. Volume and anomaly rate are separate charts, never a dual axis.
