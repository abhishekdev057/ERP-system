# Nexora Ubuntu 4 GB Deployment

This setup is tuned for a single Ubuntu server with `4 GB RAM`, `PM2`, `Nginx`, and the current filesystem-based upload model.

## What this setup includes

- `PM2` process management via [`../ecosystem.config.cjs`](../ecosystem.config.cjs)
- public health endpoint at [`../src/app/api/health/route.ts`](../src/app/api/health/route.ts)
- `Nginx` reverse proxy template at [`../nginx/nexora-4gb.conf`](../nginx/nexora-4gb.conf)
- Ubuntu bootstrap script at [`../scripts/bootstrap-ubuntu-4gb.sh`](../scripts/bootstrap-ubuntu-4gb.sh)
- deploy script at [`../scripts/deploy-ubuntu-4gb.sh`](../scripts/deploy-ubuntu-4gb.sh)
- tuned production env template at [`../.env.production.example`](../.env.production.example)

## Honest expectation

This setup is designed to be stable on `4 GB RAM`, but a single machine cannot guarantee perfect zero-downtime deploys during restarts. It does:

- keep PDF rendering to one Chromium render at a time
- keep extraction concurrency soft by default
- expose health checks
- restart automatically if the process grows too large

For true zero downtime, you still need at least two app nodes or a blue-green setup.

## 1. Bootstrap the server

Run on a fresh Ubuntu machine:

```bash
sudo APP_USER=$USER APP_DIR=/var/www/nexora bash scripts/bootstrap-ubuntu-4gb.sh
```

Then install browser dependencies for Puppeteer:

```bash
bash scripts/install-puppeteer-deps-ubuntu.sh
```

## 2. Place the app

Recommended location:

```bash
/var/www/nexora
```

Example:

```bash
git clone <your-repo-url> /var/www/nexora
cd /var/www/nexora
```

## 3. Configure environment

Create the production env:

```bash
cp .env.production.example .env
```

Fill at least:

- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `PUBLIC_APP_ORIGIN`
- `DATABASE_URL`
- `DATABASE_URL_UNPOOLED`
- `GEMINI_API_KEY`
- `PUPPETEER_EXECUTABLE_PATH`

## 4. Deploy the app

```bash
cd /var/www/nexora
bash scripts/deploy-ubuntu-4gb.sh
```

This script will:

- install dependencies
- sync the Prisma schema with `npm run db:push`
- build into a versioned `.next-releases/` directory without touching the live bundle
- gracefully reload the single PM2 cluster worker after the replacement is healthy
- roll back to the previous bundle if the health check fails
- verify `/api/health?deep=1`

## 5. Configure Nginx

For a new host, copy the generic template:

```bash
sudo cp nginx/nexora-4gb.conf /etc/nginx/sites-available/nexora
sudo ln -sf /etc/nginx/sites-available/nexora /etc/nginx/sites-enabled/nexora
sudo rm -f /etc/nginx/sites-enabled/default
```

The current production host uses `nginx/nexora-live.conf`; it includes
`nginx/nexora-app-locations.conf` for both live domains so upload and private
storage settings remain identical.

Important:

- update `server_name`
- if your app path is not `/var/www/nexora`, update the `/uploads/` alias path
- update the `/_protected_storage/` alias to the same app path
- add `LOCAL_PRIVATE_STORAGE_ACCEL_PREFIX=/_protected_storage` to `.env` so authenticated private downloads are served with Nginx `X-Accel-Redirect`
- the template streams request bodies to Next.js (`proxy_request_buffering off`) and accepts up to 1 GB at the proxy; each application route still enforces its own safer file limit

Then validate and reload:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## 6. Make PM2 survive reboots

```bash
pm2 save
pm2 startup
```

PM2 will print one command. Run that command once with `sudo`.

## 7. Health checks

Shallow health:

```bash
curl http://127.0.0.1:3000/api/health
```

Deep health:

```bash
curl http://127.0.0.1:3000/api/health?deep=1
```

## 8. Useful operations

View PM2 status:

```bash
pm2 status
```

View logs:

```bash
pm2 logs nexora-app
tail -f logs/pm2-error.log
```

Force a fresh deploy:

```bash
git pull
bash scripts/deploy-ubuntu-4gb.sh
```

## 9. 4 GB tuning defaults

These are already encoded in the repo:

- `PDF_RENDER_MAX_CONCURRENCY=1`
- `IMAGE_EXTRACTION_ROUTE_CONCURRENCY=1`
- `SERVER_EXTRACT_BATCH_SIZE=6`
- `SERVER_EXTRACT_MAX_CONCURRENT_BATCHES=1`
- `SHARED_BROWSER_IDLE_CLOSE_MS=45000`
- `NODE_OPTIONS=--max-old-space-size=1536`

If the server still gets tight under load, reduce further:

- `BOOK_UPLOAD_MAX_MB=80`
- `GEMINI_SOFT_HOURLY_LIMIT=24`

## 10. Where to monitor the system

Admin live status is available in the app at:

- `/admin/dashboard`

That console now shows:

- CPU and memory usage
- process RSS and peak RSS
- DB health and latency
- RAG cache/runtime status
- PDF render queue state
- extraction concurrency state
- local uploads/cache/backups footprint
