# Deploying the BlazeRent Admin dashboard

The dashboard is a small Node/Express app (`server.js`) that **only reads**
from your existing PostgreSQL database and serves `index.html` / `mobile.html`.

It needs one environment variable:

```
DATABASE_URL = postgresql://steam:steam@<host>:5432/steamrent
```

The `+asyncpg` form your bot uses also works — the app strips it automatically.

---

## Option A (recommended): run it on the droplet, next to the database

Because the database is reachable inside the droplet's Docker network as `db`,
the simplest and most secure setup is to run the dashboard there too. Nothing
gets exposed publicly except the dashboard's own web port.

Add this service to the droplet's existing `docker-compose.yml` (the one that
already defines `db` and the bot):

```yaml
  admin:
    build: ./blazerent-admin        # path to this repo on the droplet
    environment:
      DATABASE_URL: postgresql://steam:steam@db:5432/steamrent
    ports:
      - "3000:3000"                 # or put it behind your existing nginx
    depends_on:
      - db
    restart: unless-stopped
```

Then:

```bash
git clone https://github.com/blaze1235/blazerent-web blazerent-admin
docker compose up -d --build admin
```

The dashboard will be available on the droplet's IP at port 3000. `db` resolves
on the shared network, so no firewall changes and no public database exposure.

---

## Option B: keep the dashboard on Railway, expose Postgres publicly

Only if you want to stay on Railway. This exposes the database to the internet,
so it is less secure — use a strong password and, ideally, a firewall rule that
only allows Railway.

On the droplet:

1. Publish the Postgres port in `docker-compose.yml`:
   ```yaml
   db:
     ports:
       - "5432:5432"
   ```
   and `docker compose up -d db`.
2. Open the firewall for 5432 (DigitalOcean cloud firewall / `ufw allow 5432`).

On Railway → your service → Variables:

```
DATABASE_URL = postgresql://steam:steam@<DROPLET_PUBLIC_IP>:5432/steamrent
```

If your Postgres requires SSL, also set `DATABASE_SSL=true`.
