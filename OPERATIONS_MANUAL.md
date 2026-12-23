# JyotishEphemeris Operations Manual

This manual covers end-to-end operation of **JyotishEphemeris** (both the **Python FastAPI microservice** and the **React/Vite web workbench**) across **local development machines** and **remote production/staging environments**.

---

## Table of Contents

1. [System Prerequisites](#1-system-prerequisites)
2. [Configuration Reference](#2-configuration-reference)
3. [Local Operations](#3-local-operations)
   - [3.1 macOS (Homebrew)](#31-macos-homebrew)
   - [3.2 Linux (Ubuntu / Debian)](#32-linux-ubuntu--debian)
   - [3.3 Windows (WSL2)](#33-windows-wsl2)
   - [3.4 Running Both Services Locally](#34-running-both-services-locally)
   - [3.5 Installing Official `.se1` Ephemeris Files](#35-installing-official-se1-ephemeris-files)
   - [3.6 Local Verification & Smoke Checks](#36-local-verification--smoke-checks)
4. [Remote Operations & Deployment](#4-remote-operations--deployment)
   - [4.1 Docker Deployment (Backend & Frontend)](#41-docker-deployment-backend--frontend)
   - [4.2 Docker Compose Stack](#42-docker-compose-stack)
   - [4.3 Bare-Metal / VM Deployment (`systemd` + Nginx + TLS)](#43-bare-metal--vm-deployment-systemd--nginx--tls)
   - [4.4 Serverless / PaaS Deployment (Cloud Run Example)](#44-serverless--paas-deployment-cloud-run-example)
   - [4.5 Connecting the Remote Workbench to the Remote API](#45-connecting-the-remote-workbench-to-the-remote-api)
5. [Security Hardening Checklist](#5-security-hardening-checklist)
6. [Monitoring, Health Checks & Logging](#6-monitoring-health-checks--logging)
7. [Performance & Concurrency Tuning](#7-performance--concurrency-tuning)
8. [Maintenance, Upgrades & Rollback](#8-maintenance-upgrades--rollback)
9. [Troubleshooting Runbook](#9-troubleshooting-runbook)

---

## 1. System Prerequisites

| Component | Minimum Version | Notes |
| --- | --- | --- |
| Python | `3.11+` | Required for `zoneinfo` and Pydantic v2 typing. |
| C build toolchain | `gcc` / `clang` (Xcode CLT on macOS) | Required only if `pyswisseph` compiles from source (when no wheel matches platform). |
| Node.js | `20 LTS+` (with `npm`) | Runs Vite dev/build and TypeScript unit tests via `tsx`. |
| Outbound HTTPS | Port `443` to `geocoding-api.open-meteo.com` | Needed only for Auto place-to-coordinate lookup. Manual lat/lon/timezone mode works completely offline. |
| Docker (optional) | `24+` with Compose v2 | Recommended for reproducible remote deployments. |

---

## 2. Configuration Reference

Copy `.env.example` to `.env` for local defaults, or inject environment variables directly in remote orchestrators:

```bash
cp .env.example .env
```

| Variable | Default | Required | Description |
| --- | --- | --- | --- |
| `SWE_EPHE_PATH` | `./ephe` | No | Absolute or relative path containing `sepl_*.se1` and `semo_*.se1`. Falls back to `moseph` if files are missing. |
| `JYOTISH_CORS_ORIGINS` | `http://localhost:3000` | Remote: **Yes** | Comma-separated exact origins allowed by FastAPI CORS middleware (e.g., `https://studio.example.com,https://app.example.com`). Never use `*`. |
| `PORT` | `8000` | No | Port bound by `uvicorn` in process-manager/container startup scripts. |
| `APP_URL` | (runtime) | No | Hosted web app URL injected by PaaS runtimes. |

> **Important:** `uvicorn` does not automatically load `.env` unless you pass `--env-file .env` or export variables in your shell/systemd unit/container runtime.

---

## 3. Local Operations

### 3.1 macOS (Homebrew)

```bash
# Install prerequisites if missing
xcode-select --install || true
brew install python@3.12 node

# Confirm versions
python3 --version
node --version
npm --version
```

### 3.2 Linux (Ubuntu / Debian)

```bash
sudo apt-get update
sudo apt-get install -y python3 python3-venv python3-dev build-essential curl
# Install Node.js 20 LTS if not already present (e.g., via nvm or NodeSource)
```

### 3.3 Windows (WSL2)

Use Ubuntu inside WSL2 and follow **Section 3.2**. Native Windows without WSL2 may require Microsoft Visual C++ Build Tools if compiling `pyswisseph` from source; WSL2 avoids compiler issues and matches Linux production containers.

### 3.4 Running Both Services Locally

Use **two terminals** from the repository root:

**Terminal 1 — Python FastAPI Microservice (`http://localhost:8000`)**

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

export SWE_EPHE_PATH="./ephe"
export JYOTISH_CORS_ORIGINS="http://localhost:3000"

# Development (auto-reload, single worker)
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --workers 1

# Or production-style local run (no reload)
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
```

Interactive API docs are immediately available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

**Terminal 2 — React / Vite Workbench (`http://localhost:3000`)**

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Click **Probe Service** in the top bar (or open the **API Contract** tab) to confirm live connectivity to `http://localhost:8000`.

> **Note on `bun.lock`:** This repository includes a template `bun.lock`. Running `npm install` works normally using `package.json`; you do not need Bun installed. If you prefer Bun, `bun install && bun run dev` also works.

### 3.5 Installing Official `.se1` Ephemeris Files

The repository ships an empty `ephe/` directory (with `.gitkeep`) so you can run immediately in analytical **Moshier (`moseph`)** mode. To enable full Swiss Ephemeris (`swieph`) precision:

1. Obtain `sepl_18.se1` and `semo_18.se1` (and optionally `seas_18.se1`) from the official Astrodienst Swiss Ephemeris distribution (`https://www.astro.com/swisseph/`). Verify licensing requirements (see `README.md` § Licensing).
2. Place them inside `./ephe/` (or the directory referenced by `SWE_EPHE_PATH`).
3. Verify permissions allow read access by the service user (`chmod 644 ephe/*.se1`).
4. Restart `uvicorn` (or hit `GET /health`—`resolve_ephe_config()` inspects disk dynamically on `/health` and on every request).
5. Confirm `/health` reports `"ephe_mode": "swieph"`.

### 3.6 Local Verification & Smoke Checks

Run automated test suites:

```bash
# Python unit + FastAPI integration tests
source .venv/bin/activate
pytest -v tests/test_kundli.py

# TypeScript pure-logic unit tests
npx tsx --test src/lib/ephemerisEngine.test.ts src/lib/geocoding.test.ts

# TypeScript type-check & production frontend bundle
npm run lint
npm run build
```

Run live `curl` smoke tests against the running backend:

```bash
# 1. Health check
curl -sS http://localhost:8000/health | python3 -m json.tool

# 2. Place geocoding check
curl -sS "http://localhost:8000/v1/places/search?q=Varanasi&count=3" | python3 -m json.tool

# 3. Explicit coordinates kundli request
curl -sS -X POST http://localhost:8000/v1/charts/kundli \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Aarav Sharma",
    "date": "1994-08-15",
    "time": "09:42",
    "place": "New Delhi, India",
    "latitude": 28.6139,
    "longitude": 77.209,
    "altitude": 216,
    "timezone": "Asia/Kolkata",
    "ayanamsa": "lahiri",
    "transit_at_utc": "2026-12-20T05:54:27Z"
  }' | python3 -m json.tool

# 4. Auto-geocoded place-only kundli request
curl -sS -X POST http://localhost:8000/v1/charts/kundli \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Varanasi Auto Test",
    "date": "1996-05-15",
    "time": "08:30",
    "place": "Varanasi, India",
    "ayanamsa": "lahiri"
  }' | python3 -m json.tool
```

---

## 4. Remote Operations & Deployment

### 4.1 Docker Deployment (Backend & Frontend)

Create these Dockerfiles in your deployment pipeline (or repository root if you choose to commit them).

**Backend `Dockerfile.api`**

```dockerfile
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    SWE_EPHE_PATH=/app/ephe \
    PORT=8000

RUN apt-get update && apt-get install -y --no-install-recommends \
      gcc libc6-dev curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY ephe ./ephe

# Run as non-root user
RUN useradd --create-home --shell /usr/sbin/nologin appuser && \
    chown -R appuser:appuser /app
USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT}/health || exit 1

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --workers 2"]
```

**Frontend `Dockerfile.web`**

```dockerfile
FROM node:22-alpine AS build
WORKDIR /web
COPY package.json ./
RUN npm install
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY app ./app
COPY tests ./tests
COPY requirements.txt .env.example README.md OPERATIONS_MANUAL.md ./
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

> Because `src/components/presets.ts` uses Vite `?raw` imports to show the live Python source and documentation inside the **Service Code** tab, include `app/`, `tests/`, `requirements.txt`, `.env.example`, `README.md`, and `OPERATIONS_MANUAL.md` in the frontend build stage.

### 4.2 Docker Compose Stack

Example `docker-compose.yml` for a single remote VM:

```yaml
services:
  api:
    build:
      context: .
      dockerfile: Dockerfile.api
    restart: unless-stopped
    environment:
      SWE_EPHE_PATH: /app/ephe
      JYOTISH_CORS_ORIGINS: "https://jyotish.example.com"
      PORT: "8000"
    volumes:
      # Mount .se1 files read-only without rebuilding images
      - ./ephe:/app/ephe:ro
    ports:
      - "127.0.0.1:8000:8000"

  web:
    build:
      context: .
      dockerfile: Dockerfile.web
    restart: unless-stopped
    ports:
      - "127.0.0.1:3000:80"
    depends_on:
      - api
```

Launch and inspect:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f api
```

Bind container ports to `127.0.0.1` and expose them publicly only through a TLS-terminating reverse proxy (see Section 4.3).

### 4.3 Bare-Metal / VM Deployment (`systemd` + Nginx + TLS)

**1. Provision directory and virtualenv**

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin jyotish
sudo mkdir -p /opt/jyotish
sudo chown -R jyotish:jyotish /opt/jyotish
# Copy/clone repository to /opt/jyotish, then:
sudo -u jyotish python3 -m venv /opt/jyotish/.venv
sudo -u jyotish /opt/jyotish/.venv/bin/pip install --upgrade pip
sudo -u jyotish /opt/jyotish/.venv/bin/pip install -r /opt/jyotish/requirements.txt
```

**2. Create `/etc/systemd/system/jyotish-api.service`**

```ini
[Unit]
Description=JyotishEphemeris FastAPI Microservice
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=jyotish
Group=jyotish
WorkingDirectory=/opt/jyotish
Environment="SWE_EPHE_PATH=/opt/jyotish/ephe"
Environment="JYOTISH_CORS_ORIGINS=https://jyotish.example.com"
Environment="PORT=8000"
ExecStart=/opt/jyotish/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 2
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadOnlyPaths=/opt/jyotish/ephe

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now jyotish-api
sudo systemctl status jyotish-api
```

**3. Build static frontend bundle**

```bash
cd /opt/jyotish
npm ci # or npm install
npm run build
sudo cp -r dist/* /var/www/jyotish-web/
```

**4. Configure Nginx reverse proxy**

```nginx
server {
    listen 80;
    server_name jyotish.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name jyotish.example.com;

    ssl_certificate     /etc/letsencrypt/live/jyotish.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/jyotish.example.com/privkey.pem;

    root /var/www/jyotish-web;
    index index.html;

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Same-origin proxy to FastAPI (avoids cross-origin preflights)
    location ~ ^/(health|v1/) {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 15s;
    }
}
```

Issue certificates with Certbot (`sudo certbot --nginx -d jyotish.example.com`), then verify:

```bash
sudo nginx -t && sudo systemctl reload nginx
curl -fsS https://jyotish.example.com/health
```

### 4.4 Serverless / PaaS Deployment (Cloud Run Example)

Deploy the backend container from Section 4.1 (`Dockerfile.api`):

```bash
gcloud run deploy jyotish-ephemeris \
  --source . \
  --region asia-northeast1 \
  --port 8000 \
  --cpu 1 \
  --memory 512Mi \
  --min-instances 0 \
  --max-instances 10 \
  --set-env-vars "SWE_EPHE_PATH=/app/ephe,JYOTISH_CORS_ORIGINS=https://jyotish.example.com" \
  --allow-unauthenticated
```

If using Cloud Run with an internal Node/Express BFF (recommended for closed APIs), replace `--allow-unauthenticated` with `--no-allow-unauthenticated` and invoke it with an IAM identity token.

For PaaS hosts like Railway, Fly.io, or Render, point the start command to:

```bash
uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 2
```

### 4.5 Connecting the Remote Workbench to the Remote API

In the **API Contract** tab of the web workbench:
1. Enter the deployed HTTPS base URL in **Local FastAPI Base URL** (e.g., `https://api.jyotish.example.com` or `https://jyotish.example.com` if proxied under the same origin).
2. Click **GET /health** to confirm `ok=true`, `ephe_mode`, and `ephe_version`.
3. Click **POST /v1/charts/kundli** to execute a live calculation and replace the preview JSON with the live `ephe_mode: "remote"` response.

---

## 5. Security Hardening Checklist

- **Exact CORS Allowlist:** Always set `JYOTISH_CORS_ORIGINS` to explicit HTTPS origins in remote environments; never use wildcard `*`.
- **TLS Everywhere:** Terminate HTTPS at Nginx, Caddy, Cloudflare, or your cloud load balancer before traffic reaches `uvicorn`.
- **Rate Limiting:** Put rate limits on `/v1/places/search` (protects Open-Meteo outbound quota) and `/v1/charts/kundli` (e.g., Nginx `limit_req_zone 10r/s burst=20`).
- **Disable Docs on Public High-Security APIs (optional):** If you prefer hiding `/docs` and `/openapi.json` in production, pass `docs_url=None, redoc_url=None, openapi_url=None` to `FastAPI(...)` behind a config flag.
- **Non-Root Container & Read-Only Ephemeris Mount:** Always run the API user without write access to code or `.se1` files.
- **Network Egress Control:** Restrict outbound egress to TCP `443` for `geocoding-api.open-meteo.com` if auto-geocoding is enabled; otherwise block outbound egress completely and require explicit coordinates in requests.
- **No Secrets in Client Code:** This repository requires zero API keys for ephemeris or geocoding; if you later add authentication or commercial API keys, keep them strictly server-side in environment variables.

---

## 6. Monitoring, Health Checks & Logging

| Check | Endpoint / Command | Expected Result |
| --- | --- | --- |
| Liveness & readiness | `GET /health` | HTTP `200`, `{"ok": true, "ephe_mode": "swieph"\|"moseph", "ephe_version": "...", "ephe_path": "..."}` |
| Calculation smoke | `POST /v1/charts/kundli` (known fixture) | HTTP `200`, exact `chart_key`, 9 `planets`, 12 `houses`, `ephe_mode: "remote"` |
| Geocoding smoke | `GET /v1/places/search?q=London&count=1` | HTTP `200`, non-empty `results[]` |
| `systemd` logs | `sudo journalctl -u jyotish-api -f` | Structured uvicorn access & error logs |
| Docker logs | `docker compose logs -f --tail=100 api` | Container stdout/stderr logs |

Recommended alerting thresholds:
- Alert if `GET /health` returns non-200 or times out (>5s) for 2 consecutive probes.
- Alert if `ephe_mode` unexpectedly flips from `"swieph"` to `"moseph"` in an environment where `.se1` files are mounted (indicates missing/unreadable mount).
- Monitor HTTP `502` rate on `/v1/places/search` (indicates Open-Meteo upstream degradation or egress firewall issue).
- Monitor p95 latency on `POST /v1/charts/kundli`: typical pure-ephemeris compute is `<15 ms`; auto-geocoded requests add Open-Meteo round-trip latency (capped at `5.0s` timeout).

---

## 7. Performance & Concurrency Tuning

- **CPU-Bound Lock Behavior:** Each process uses `SWE_LOCK` (`threading.Lock`) to protect Swiss Ephemeris C global state. Because a single calculation completes in a few milliseconds, 1 worker easily serves dozens of requests/sec, and scaling `--workers N` (typically `1 × vCPU` to `2 × vCPU`) scales linearly across cores.
- **Keep Workers Stateless:** The service stores no mutable user data on disk or in memory; you can safely add/remove container replicas behind any load balancer.
- **Caching Opportunity:** Because `chart_key` uniquely identifies `(date, time, lat, lon, alt, timezone, ayanamsa)` for natal chart positions, downstream BFFs (e.g., Node/Express or Redis) can cache natal calculations by `chart_key` (only `transits` and `dasha.current_*` depend on `transit_at_utc`).

---

## 8. Maintenance, Upgrades & Rollback

### Upgrading Code & Dependencies

```bash
# 1. Pull latest revision
git fetch --all && git checkout <tag-or-branch>

# 2. Backend update
source .venv/bin/activate
pip install -r requirements.txt
pytest -v tests/test_kundli.py

# 3. Frontend update
npm install
npx tsx --test src/lib/ephemerisEngine.test.ts src/lib/geocoding.test.ts
npm run lint
npm run build

# 4. Restart services
sudo systemctl restart jyotish-api   # or: docker compose up -d --build
```

### Updating `.se1` Files

1. Place new `.se1` files in a staging directory and verify checksums.
2. Swap them atomically into `SWE_EPHE_PATH` (or update the bind mount path and redeploy).
3. Verify `GET /health` reports `"ephe_mode": "swieph"`.

### Rollback

- **Docker / Cloud Run:** Shift traffic back to the previous immutable image tag / revision (`gcloud run services update-traffic ... --to-revisions <PREV>=100`).
- **systemd VM:** Check out the previous git tag, reinstall dependencies if `requirements.txt` changed, rebuild `dist/`, and run `sudo systemctl restart jyotish-api`.
- **Database migrations:** None required (the service is completely stateless).

---

## 9. Troubleshooting Runbook

| Symptom | Likely Cause | Resolution |
| --- | --- | --- |
| `npm install` fails with `ERESOLVE` on `esbuild` vs `vite` | Outdated `esbuild` pin in an older checkout | Ensure `package.json` specifies `"esbuild": "^0.28.0"`, delete `node_modules`, and re-run `npm install`. |
| `503 Service Unavailable: pyswisseph is not installed` | Started `uvicorn` outside `.venv` or missing dependency | Activate `.venv` (`source .venv/bin/activate`) and run `pip install -r requirements.txt`. |
| `/health` reports `"ephe_mode": "moseph"` despite having `.se1` files | Wrong `SWE_EPHE_PATH`, missing either `sepl_*.se1` or `semo_*.se1`, or unreadable permissions | Verify both `sepl_*.se1` and `semo_*.se1` exist inside the exact path printed by `GET /health` (`ephe_path`) and are readable by the process user. |
| Browser shows CORS error calling live FastAPI | Origin mismatch in `JYOTISH_CORS_ORIGINS` | Add the exact frontend origin (scheme + host + port, no trailing slash) to `JYOTISH_CORS_ORIGINS` and restart the API. |
| `422 Unknown IANA timezone` on Windows or minimal Linux | Missing OS tzdata database | Confirm `tzdata>=2024.1` from `requirements.txt` is installed in the active `.venv`. |
| `502 Geocoding service is unreachable` | No outbound HTTPS access, DNS failure, or Open-Meteo timeout | Check firewall/egress rules to `geocoding-api.open-meteo.com:443`, or supply `latitude`, `longitude`, `altitude`, and `timezone` explicitly (Manual mode). |
| `404 Could not find coordinates for place` | Ambiguous or misspelled place string | Try a shorter city name (e.g., `"Varanasi"` instead of a neighborhood), use `/v1/places/search` to pick a match, or enter coordinates manually. |
| `422 Provide both latitude and longitude together` | Only one of `latitude` or `longitude` was sent | Supply both numbers together, or omit both to auto-resolve from `place`. |
| UI looks stale after editing frontend code | Browser cache or dev server not restarted | Hard-refresh browser (`Cmd/Ctrl+Shift+R`) and restart `npm run dev`. |
