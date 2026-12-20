# JyotishEphemeris

A thread-safe Python FastAPI microservice powered by **Swiss Ephemeris (`pyswisseph`)**, built to plug directly into the Node/Express **JyotishStudio** server at `http://localhost:8000`.

## Quick Start

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Copy environment defaults (optional)
cp .env.example .env

# Single-worker launch protects Swiss Ephemeris C state alongside the in-process threading.Lock
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
```

Run the test suite:

```bash
pytest -v tests/test_kundli.py
```

## Endpoints

- `GET /health` → `{ "ok": true, "ephe_mode": "swieph" | "moseph", "ephe_path": "..." }`
- `POST /v1/charts/kundli` → Full natal chart (Sun–Saturn, `TRUE_NODE` Rahu, derived Ketu `+180°`, Whole-Sign/Lagna houses), `ayanamsa.value_deg`, Vimshottari Mahadasha/Antardasha timeline, Gochar transits, scored `transit_factors`, and deterministic SHA-256 `chart_key`.

## Swiss Ephemeris `.se1` Files Placement

By default the service reads `SWE_EPHE_PATH` (default `./ephe`).

1. Place the official Swiss Ephemeris planetary data files inside `./ephe/`:
   - `sepl_18.se1` (Planets, 1800–2399 CE)
   - `semo_18.se1` (Moon, 1800–2399 CE)
   - `seas_18.se1` (Optional main asteroids)
2. When both `sepl_*.se1` and `semo_*.se1` are present, JyotishEphemeris automatically uses `FLG_SWIEPH | FLG_SIDEREAL | FLG_SPEED` (`ephe_mode: "swieph"`).
3. When `.se1` files are absent (or a requested epoch falls outside the installed file span), it falls back cleanly to the built-in Moshier analytical ephemeris using `FLG_MOSEPH | FLG_SIDEREAL | FLG_SPEED` (`ephe_mode: "moseph"`).

## Thread Safety & Concurrency

Swiss Ephemeris stores sidereal mode (`swe.set_sid_mode`), topocentric location (`swe.set_topo`), and ephemeris path (`swe.set_ephe_path`) in process-global C state. Every request acquires `SWE_LOCK` (`threading.Lock`) before mutating or querying Swiss Ephemeris, and you should scale horizontally across multiple processes (`--workers N` only when running isolated stateless workers) rather than mutating global state without locking.

## Node/Express Integration

```ts
const EPHEMERIS_URL = process.env.EPHEMERIS_URL ?? "http://localhost:8000";

app.post("/api/kundli", async (req, res) => {
  const upstream = await fetch(`${EPHEMERIS_URL}/v1/charts/kundli`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req.body),
  });
  const data = await upstream.json();
  res.status(upstream.status).json(data);
});
```

CORS defaults to `http://localhost:3000` (override via comma-separated `JYOTISH_CORS_ORIGINS`).

## Licensing Note (AGPL-3.0 vs Commercial)

`pyswisseph` and the underlying **Swiss Ephemeris** library by Astrodienst AG are dual-licensed:

- **GNU Affero General Public License v3 (AGPL-3.0)**: Free for open-source projects, personal local study, or network services whose complete corresponding source code is disclosed under AGPL-3.0.
- **Commercial / Professional License**: If you deploy JyotishEphemeris inside a closed-source commercial SaaS product or proprietary API without disclosing your source under AGPL-3.0, you must purchase a Swiss Ephemeris Professional License from Astrodienst AG (`https://www.astro.com/swisseph/`).

Note that this licensing notice covers `pyswisseph` and the `.se1` ephemeris data files; the FastAPI wrapper code in `app/` may be licensed under your own chosen terms consistent with your Swiss Ephemeris license.
