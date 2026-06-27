# BlazeRent Analytics

Analytics dashboard for the steam-rent admin panel. It **reads only** (no
writes) from the existing PostgreSQL database — the same one the bot uses — and
renders an analytics dashboard.

## Structure

```
.
├── public/
│   ├── index.html          # desktop dashboard
│   └── mobile.html         # mobile dashboard (index redirects here on small screens)
├── db.js                   # createPool() — Postgres connection from DATABASE_URL
├── analytics.js            # loadAll(pool) + computeAnalytics(data) — queries & math
├── analytics-router.js     # createAnalyticsRouter(pool) — Express router (/data, /refresh, /meta)
├── server.js               # standalone entry point (creates pool, mounts router, serves public/)
├── Dockerfile
└── package.json
```

The analytics logic is split out so it can be embedded into another app, not
just run standalone.

## Configuration

One environment variable:

```
DATABASE_URL = postgresql://USER:PASS@db:5432/steamrent
```

The `postgresql+asyncpg://…` form the bot uses is accepted too — it's
normalised automatically. Set `DATABASE_SSL=true` if your Postgres requires SSL.

## API

| Method | Path           | Purpose                                  |
|--------|----------------|------------------------------------------|
| GET    | `/api/data`    | Full analytics payload (cached 60s)      |
| POST   | `/api/refresh` | Clear the cache so the next read is live |
| GET    | `/api/meta`    | Data source info                         |

---

## Option 1 — Embed as a page in the admin panel (recommended)

The dashboard is designed to drop into the existing admin panel next to the
promo-codes / clubs pages. Mount the router on the admin app's existing Express
server, reusing its database pool:

```js
const { createAnalyticsRouter } = require('./blazerent-analytics/analytics-router');

// `pool` is the admin panel's existing pg Pool
app.use('/admin/analytics/api', createAnalyticsRouter(pool));

// serve the page itself
app.use('/admin/analytics', express.static('blazerent-analytics/public'));
```

Then add an "Analytics" link to the admin nav pointing at `/admin/analytics`.
The page's `API_BASE` (top of `public/index.html` / `public/mobile.html`)
must match where the router is mounted — change `/api` to
`/admin/analytics/api`.

## Option 2 — Run as a standalone service

```bash
npm install
DATABASE_URL=postgresql://USER:PASS@db:5432/steamrent npm start
# dashboard on http://localhost:3000
```

Or with Docker / docker-compose, alongside the database:

```yaml
  analytics:
    build: ./blazerent-analytics
    environment:
      DATABASE_URL: postgresql://USER:PASS@db:5432/steamrent
    ports:
      - "3001:3000"      # host 3001 -> container 3000
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped
```
