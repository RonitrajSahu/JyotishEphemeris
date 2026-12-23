# JyotishEphemeris

**JyotishEphemeris** is a dual-layer Vedic astrology (Jyotish) ephemeris platform combining:

1. **A thread-safe Python FastAPI microservice** (`app/`) backed by **Swiss Ephemeris (`pyswisseph`)** for high-precision sidereal charts, Whole-Sign houses, Vimshottari dashas, Gochar transit notes, and Open-Meteo geocoding.
2. **An interactive React + TypeScript + Vite workbench** (`src/`) featuring a live sidereal chart wheel, Auto/Manual place geocoding, historical timezone verification presets, an in-browser Meeus analytical preview engine, an API contract explorer, and a built-in source code browser.

For step-by-step local setup, Docker/cloud deployment, reverse-proxy TLS configuration, monitoring, and incident troubleshooting, see **[OPERATIONS_MANUAL.md](./OPERATIONS_MANUAL.md)**.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Repository Layout](#repository-layout)
- [API Contract](#api-contract)
- [Python Backend Components (`app/`)](#python-backend-components-app)
- [Python Test Suite (`tests/`)](#python-test-suite-tests)
- [Frontend Components (`src/`)](#frontend-components-src)
- [Configuration & Environment Variables](#configuration--environment-variables)
- [Swiss Ephemeris `.se1` Files & Fallback Behavior](#swiss-ephemeris-se1-files--fallback-behavior)
- [Thread Safety & Concurrency Model](#thread-safety--concurrency-model)
- [Node / Express Integration Example](#node--express-integration-example)
- [Quick Start](#quick-start)
- [Licensing (AGPL-3.0 vs Commercial)](#licensing-agpl-30-vs-commercial)

---

## Architecture Overview

```text
┌─────────────────────────────┐         HTTPS (place lookup)
│  React / Vite Workbench     │──────────────────────────────────► Open-Meteo Geocoding API
│  (http://localhost:3000)    │                                    (lat, lon, elevation, TZ)
│                             │
│  • In-browser Meeus preview │         HTTP JSON (optional live)
│  • Interactive wheel/tables │──────────────────────────────────► FastAPI Microservice
│  • API tester & code viewer │                                    (http://localhost:8000)
└─────────────────────────────┘                                    │
                                                                   ├── GET  /health
                                                                   ├── GET  /v1/places/search
                                                                   └── POST /v1/charts/kundli
                                                                            │
                                                      ┌─────────────────────┴─────────────────────┐
                                                      ▼                                           ▼
                                        Open-Meteo Geocoding API                    SWE_LOCK (threading.Lock)
                                        (when lat/lon/tz omitted)                   pyswisseph C library
                                                                                    (.se1 swieph / moseph)
```

- When the FastAPI service is not reachable from the browser, the workbench renders a deterministic **in-browser Meeus analytical preview** (`ephe_mode: "local"`) using the exact same JSON contract structure as the Python service.
- When connected to the live FastAPI service (`POST /v1/charts/kundli`), responses use `ephe_mode: "remote"` and report the installed Swiss Ephemeris version (`ephe_version`).

---

## Repository Layout

| Path | Layer | Responsibility |
| --- | --- | --- |
| `app/__init__.py` | Backend | Python package marker for the FastAPI service. |
| `app/main.py` | Backend | FastAPI app initialization, CORS middleware, route handlers, error translation, and orchestration. |
| `app/schemas.py` | Backend | Strict Pydantic v2 request/response contracts, regex/calendar/IANA timezone validators, and cross-field validation. |
| `app/ephemeris.py` | Backend | Thread-safe Swiss Ephemeris wrapper (`SWE_LOCK`), `.se1`/`moseph` fallback, ayanamsa mapping, Lagna & Whole-Sign houses, `TRUE_NODE` Rahu, derived Ketu (`+180°`), `chart_key` generation. |
| `app/dasha.py` | Backend | 120-year Vimshottari Mahadasha and Antardasha calculation from natal Moon sidereal longitude. |
| `app/transits.py` | Backend | Gochar transit note generation relative to natal Lagna and natal Moon (`as_of_date` + `notes[]`). |
| `app/geocoding.py` | Backend | Open-Meteo Geocoding API client returning validated latitude, longitude, altitude (meters), and IANA timezone. |
| `tests/test_kundli.py` | Tests | Pytest unit and integration tests for IST/DST conversions, astronomical invariants, contract keys, geocoding, and FastAPI endpoints. |
| `ephe/.gitkeep` | Data | Default target directory for official Swiss Ephemeris `.se1` planetary data files (`SWE_EPHE_PATH`). |
| `requirements.txt` | Config | Pinned Python runtime and test dependencies (including `tzdata` for cross-platform IANA timezone rules). |
| `src/main.tsx` | Frontend | React 19 entrypoint mounting `<App />` into `#root`. |
| `src/index.css` | Frontend | Tailwind CSS v4 import and typography/theme tokens (`IBM Plex Sans`, `JetBrains Mono`). |
| `src/App.tsx` | Frontend | Top-level application shell, 3-zone header, state management, Auto geocode-on-submit flow, live FastAPI probe/POST integration, and tab routing. |
| `src/lib/ephemerisEngine.ts` | Frontend | Pure TypeScript Meeus-inspired ephemeris engine, `Intl` IANA timezone converter, Vimshottari dasha engine, Gochar drishti & factor scoring, pure-JS SHA-256 helper, exact `KundliContractResponse` mapper, and live-response hydration helper. |
| `src/lib/ephemerisEngine.test.ts` | Tests | Node built-in `node:test` unit tests covering historical timezones, Ketu opposition, SHA-256 vector, DMS rollover, request validation, and exact contract shape. |
| `src/lib/geocoding.ts` | Frontend | Browser-side Open-Meteo Geocoding API client with `AbortSignal` support, deduplicated label formatting, and coordinate/altitude/timezone validation. |
| `src/lib/geocoding.test.ts` | Tests | `node:test` unit tests verifying label formatting, invalid row filtering, and missing elevation fallback. |
| `src/components/presets.ts` | Frontend | Reference verification chart fixtures, common IANA timezone list, ayanamsa catalog, and raw-source manifest for the Service Code viewer. |
| `src/components/ChartFormSidebar.tsx` | Frontend | Chart parameter input form with **Auto from place | Manual** toggle, live Open-Meteo **Lookup** suggestion listbox, validation error display, and preset selector. |
| `src/components/SiderealWheel.tsx` | Frontend | Interactive SVG Whole-Sign sidereal chart wheel with Lagna horizon alignment, collision-avoiding planet placement, Gochar outer transit ring, and hover readout. |
| `src/components/PlanetsDashaView.tsx` | Frontend | Tabular sidereal positions (Lagna + 9 bodies) and expandable Vimshottari Mahadasha/Antardasha timeline. |
| `src/components/TransitsFactorsView.tsx` | Frontend | Transit-over-Dasha scored factor filter (`all`, `supportive`, `conflicting`, `activation`) and full Gochar Vedic Drishti table. |
| `src/components/ApiContractView.tsx` | Frontend | Interactive FastAPI base URL tester (`GET /health`, `POST /v1/charts/kundli`), copyable `cURL` command, Express proxy snippet, and formatted Request/Response JSON panels. |
| `src/components/ServiceCodeView.tsx` | Frontend | In-app viewer for repository source files, `.env.example`, `README.md`, and `OPERATIONS_MANUAL.md` with copy and download buttons. |
| `index.html` | Config | HTML entry point loading Google Fonts and metadata. |
| `vite.config.ts` | Config | Vite build/dev server configuration (`@vitejs/plugin-react`, `@tailwindcss/vite`). |
| `tsconfig.json` | Config | TypeScript compiler configuration. |
| `package.json` | Config | Frontend dependencies and scripts (`dev`, `build`, `preview`, `lint`, `clean`). |
| `bun.lock` | Config | Bun lockfile generated by the starter template; safe to keep alongside `npm install`. |
| `.env.example` | Config | Example environment variables for both the runtime and Python microservice (no secrets). |
| `metadata.json` | Config | AI Studio applet metadata (name and description). |
| `README.md` | Docs | Complete repository and component documentation (this file). |
| `OPERATIONS_MANUAL.md` | Docs | Local and remote deployment, operations, monitoring, and troubleshooting manual. |

---

## API Contract

### 1. `GET /health`

Returns service liveness, active ephemeris engine mode, Swiss Ephemeris version, and resolved `.se1` directory path.

```json
{
  "ok": true,
  "ephe_mode": "moseph",
  "ephe_version": "Swiss Ephemeris 2.10.03 (Moshier)",
  "ephe_path": "/path/to/ephe"
}
```

### 2. `GET /v1/places/search?q=<place>&count=<1..10>`

Searches the Open-Meteo Geocoding API and returns validated matches containing geographic coordinates, elevation (meters), and IANA timezone.

| Query Param | Type | Required | Constraints |
| --- | --- | --- | --- |
| `q` | `string` | Yes | 2–120 characters |
| `count` | `integer` | No | `1`–`10` (default `6`) |

Response:

```json
{
  "query": "Varanasi",
  "results": [
    {
      "name": "Varanasi",
      "admin1": "Uttar Pradesh",
      "country": "India",
      "country_code": "IN",
      "label": "Varanasi, Uttar Pradesh, India",
      "latitude": 25.31668,
      "longitude": 83.01041,
      "altitude": 86.0,
      "timezone": "Asia/Kolkata",
      "source": "open-meteo"
    }
  ]
}
```

### 3. `POST /v1/charts/kundli`

Computes a sidereal Vedic birth chart, Whole-Sign houses, Vimshottari dasha windows, and Gochar transit notes.

#### Request Body (`KundliRequest`)

Extra unknown keys are rejected (`extra="forbid"`).

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | `string` | Yes | 1–120 chars; chart subject name. |
| `date` | `string` | Yes | Valid calendar date in `YYYY-MM-DD`. |
| `time` | `string` | Yes | 24-hour local time in `HH:MM` or `HH:MM:SS`. |
| `place` | `string` | Yes | 1–200 chars; used to auto-geocode when coordinates/timezone are omitted. |
| `latitude` | `float \| null` | No | `-90.0` to `90.0`; must be provided together with `longitude` or both omitted. |
| `longitude` | `float \| null` | No | `-180.0` to `180.0`; must be provided together with `latitude` or both omitted. |
| `altitude` | `float \| null` | No | `-500.0` to `10000.0` meters; auto-resolved during geocoding, otherwise defaults to `0`. |
| `timezone` | `string \| null` | No | Valid IANA timezone (e.g., `Asia/Kolkata`, `America/New_York`); auto-resolved if omitted. |
| `ayanamsa` | `enum` | No | `lahiri` (default), `raman`, `kp`, `fagan_bradley`, `yukteshwar`. |
| `transit_at_utc` | `string \| null` | No | Optional ISO-8601 UTC timestamp for Gochar transits and active Dasha evaluation; defaults to current UTC. |

#### Response Body (`KundliResponse`)

```json
{
  "ephe_mode": "remote",
  "ephe_version": "Swiss Ephemeris 2.10.03",
  "chart_key": "kundli_1994-08-15_0942_28.6139_77.2090_216_Asia-Kolkata_lahiri",
  "calculated_at": "2026-12-20T05:54:27.000Z",
  "utc_datetime": "1994-08-15T04:12:00.000Z",
  "julian_day_ut": 2449579.675,
  "ayanamsa": {
    "id": "lahiri",
    "label": "Lahiri (Chitrapaksha)",
    "value_deg": 23.78412
  },
  "native": {
    "name": "Aarav Sharma",
    "date": "1994-08-15",
    "time": "09:42",
    "place": "New Delhi, India",
    "latitude": 28.6139,
    "longitude": 77.209,
    "altitude": 216,
    "timezone": "Asia/Kolkata"
  },
  "lagna": {
    "longitude": 168.4215,
    "rashi_index": 5,
    "rashi": "Virgo",
    "nakshatra": "Hasta",
    "pada": 3,
    "degree_in_sign": 18.4215
  },
  "planets": [
    {
      "id": "sun",
      "name": "Sun",
      "abbr": "Su",
      "longitude": 118.2914,
      "rashi_index": 3,
      "rashi": "Cancer",
      "degree_in_sign": 28.2914,
      "nakshatra": "Ashlesha",
      "pada": 4,
      "house": 11,
      "retrograde": false,
      "speed_deg_per_day": 0.9602
    }
  ],
  "houses": [
    {
      "house": 1,
      "rashi_index": 5,
      "rashi": "Virgo",
      "cusp_longitude": 168.4215
    }
  ],
  "dasha": {
    "system": "Vimshottari",
    "moon_nakshatra_lord": "Saturn",
    "current_mahadasha": {
      "lord": "Jupiter",
      "start_date": "2019-06-12",
      "end_date": "2035-06-12"
    },
    "current_antardasha": {
      "lord": "Mercury",
      "start_date": "2024-02-04",
      "end_date": "2026-05-11"
    },
    "mahadasha_timeline": [
      {
        "lord": "Saturn",
        "start_date": "1994-08-15",
        "end_date": "2002-06-12",
        "duration_years": 7.82,
        "is_current": false
      }
    ]
  },
  "transits": {
    "as_of_date": "2026-12-20",
    "notes": [
      {
        "planet": "Saturn",
        "rashi": "Pisces",
        "house_from_lagna": 7,
        "house_from_moon": 4,
        "retrograde": false,
        "summary": "Transit Saturn activates the 7th house axis from Lagna (Pisces, 4th from Moon)."
      }
    ]
  }
}
```

#### Field Notes

- **`ephe_mode`**: `"remote"` when computed by the FastAPI microservice; `"local"` in the browser preview engine.
- **`chart_key`**: Deterministic readable identifier formatted as:
  `kundli_{YYYY-MM-DD}_{HHMM}_{lat:.4f}_{lon:.4f}_{altitude}_{timezone-with-dashes}_{ayanamsa}`
- **`houses[0].cusp_longitude`**: House 1 records the exact Ascendant (`lagna.longitude`); Houses 2–12 record their Whole-Sign boundary longitudes (`rashi_index * 30.0`).
- **`planets`**: Contains 9 bodies in fixed order: `Sun`, `Moon`, `Mercury`, `Venus`, `Mars`, `Jupiter`, `Saturn`, `Rahu` (`TRUE_NODE`), and `Ketu` (derived strictly as `(Rahu.longitude + 180.0) % 360.0` with matching retrograde state and speed).
- **`calculated_at` / `utc_datetime`**: ISO-8601 UTC strings with millisecond precision and trailing `Z`.

---

## Python Backend Components (`app/`)

### `app/main.py`
FastAPI application factory and HTTP boundary:
- `_allowed_origins()`: Reads comma-separated `JYOTISH_CORS_ORIGINS` (defaults to `http://localhost:3000`; never emits wildcard `*`).
- Configures `CORSMiddleware` allowing `GET`, `POST`, `OPTIONS` with `Content-Type` and `Accept` headers (`allow_credentials=False`).
- `GET /health`: Calls `resolve_ephe_config()` and `get_ephe_version()` to report readiness.
- `GET /v1/places/search`: Wraps `search_places()` and maps `ValueError` → `422`, `httpx.HTTPError` → `502`.
- `POST /v1/charts/kundli`:
  1. If any of `latitude`, `longitude`, or `timezone` is `None`, calls `resolve_place(payload.place)` and fills only the missing fields (preserving any manually supplied values such as `altitude`).
  2. Maps geocoding errors cleanly: `PlaceNotFoundError` → `404`, `ValueError` → `422`, `httpx.HTTPError` → `502`.
  3. Runs `compute_ephemeris()`, `compute_vimshottari_dasha()`, and `analyze_transits()`.
  4. Returns the strict `KundliResponse` payload with `ephe_mode="remote"`.
  5. Maps calculation errors: `ValueError` → `422`, `RuntimeError` (missing `pyswisseph`) → `503`, unexpected failures → `500`.

### `app/schemas.py`
Strict Pydantic v2 contract definitions:
- Enums: `AyanamsaMode` (`lahiri`, `raman`, `kp`, `fagan_bradley`, `yukteshwar`), `EpheMode` (`swieph`, `moseph`).
- Request validation (`KundliRequest`):
  - Enforces `YYYY-MM-DD` date validity via `datetime.strptime`.
  - Enforces 24-hour `HH:MM` or `HH:MM:SS` time validity.
  - Validates `timezone` via `zoneinfo.ZoneInfo` (supports historical rules via `tzdata`).
  - Model validator `validate_coordinate_pair` ensures `latitude` and `longitude` are either both provided or both omitted.
  - Normalizes `transit_at_utc` into canonical ISO-8601 UTC ending in `Z`.
- Response models: `HealthResponse`, `PlaceLookupResult`, `PlaceSearchResponse`, `AyanamsaInfo`, `NativeInfo`, `LagnaInfo`, `PlanetPosition`, `HouseInfo`, `DashaPeriodWindow`, `MahadashaTimelineItem`, `DashaInfo`, `TransitNote`, `TransitsInfo`, and `KundliResponse`.

### `app/ephemeris.py`
Core Swiss Ephemeris engine:
- `SWE_LOCK`: Module-level `threading.Lock` serializing global C state mutations (`set_ephe_path`, `set_sid_mode`, `set_topo`).
- Constants: `AYANAMSA_LABELS`, `PLANET_ABBR`, `RASHIS` (English, Sanskrit, ruler), `NAKSHATRAS` (27 spans), `VIMSHOTTARI_LORDS` (9-lord repeating sequence).
- `get_ephe_version(ephe_mode)`: Reads `swe.version` and appends `(Moshier)` when running in `moseph` fallback mode.
- `resolve_ephe_config()`: Inspects `SWE_EPHE_PATH` (default `./ephe`) for both `sepl_*.se1` and `semo_*.se1`; selects `swieph` if present, otherwise `moseph`.
- `local_to_utc(date_str, time_str, tz_name)`: Converts wall-clock local time via `zoneinfo.ZoneInfo(..., fold=0)` so historical offsets (such as 1943 wartime IST `+06:30`) and DST transitions (EDT/EST, BST/GMT) are handled accurately.
- `datetime_to_jd_ut(utc_dt)`: Uses `swe.julday(..., swe.GREG_CAL)` when `pyswisseph` is installed, with a Meeus analytical fallback for pure-Python unit tests.
- `compute_chart_key(...)`: Builds the deterministic human-readable `kundli_...` identifier.
- `lon_to_rashi(lon)`, `lon_to_nakshatra(lon)`, `whole_sign_house(planet_rashi_idx, ref_rashi_idx)`, `normalize_deg(deg)`, `format_dms(deg)`, `format_iso_ms(dt)`, `format_altitude_value(altitude)`.
- `_derive_ketu_position(rahu, lagna_rashi_idx)`: Computes exact `(rahu.longitude + 180.0) % 360.0` opposite position inheriting speed and retrograde flag.
- `compute_ephemeris(...)`: Acquires `SWE_LOCK`, configures ephemeris path/ayanamsa/topocentric observer, falls back automatically to `FLG_MOSEPH` on `swe.Error`, computes natal Lagna via `swe.houses_ex(..., b"W", swe.FLG_SIDEREAL)`, calculates all 9 natal planets and 9 Gochar transit bodies, and returns an `EphemerisComputation` dataclass.

### `app/dasha.py`
Vimshottari Dasha calculator:
- Uses `MEAN_YEAR_DAYS = 365.2425` and the canonical 120-year sequence (`Ketu 7`, `Venus 20`, `Sun 6`, `Moon 10`, `Mars 7`, `Rahu 18`, `Jupiter 16`, `Saturn 19`, `Mercury 17`).
- Determines Moon's natal nakshatra lord and elapsed fraction within the `13°20'` span.
- Back-calculates the virtual start of the birth Mahadasha before birth so Antardasha proportions within the birth period remain exact.
- Evaluates `current_mahadasha` and `current_antardasha` against `reference_utc` (derived from `transit_at_utc` or current UTC).
- Formats all window dates as `YYYY-MM-DD` and rounds `duration_years` to 2 decimals.

### `app/transits.py`
Gochar transit summary generator:
- `analyze_transits(...)`: Formats `as_of_date` (`YYYY-MM-DD`) and generates one `TransitNote` per transiting body containing `planet`, `rashi`, `house_from_lagna`, `house_from_moon`, `retrograde`, and a human-readable `summary` (highlighting retrograde motion for non-nodal planets).

### `app/geocoding.py`
Open-Meteo Geocoding client:
- Fixed HTTPS endpoint: `https://geocoding-api.open-meteo.com/v1/search` with a `5.0s` timeout via `httpx.Client`.
- `format_place_label(item)`: Joins unique non-empty `name`, `admin1`, and `country` values.
- `parse_open_meteo_results(payload)`: Filters out invalid coordinates (`lat ∈ [-90, 90]`, `lon ∈ [-180, 180]`), rejects unknown IANA timezones via `ZoneInfo`, clamps altitude to `[-500, 10000]`, and defaults missing elevation to `0.0`.
- `search_places(query, count=6)`: Enforces query length `2–120` and bounds `count` to `1–10`.
- `resolve_place(place_name)`: Returns the top match or raises `PlaceNotFoundError`.

---

## Python Test Suite (`tests/`)

### `tests/test_kundli.py`
Runs via `pytest -v tests/test_kundli.py`:
- `test_india_independence_ist_1947`: Verifies `1947-08-15 00:00:00 Asia/Kolkata` → `1947-08-14T18:30:00+00:00` (`+05:30`).
- `test_india_wartime_ist_1943_not_hardcoded`: Verifies `1943-05-01 12:00 Asia/Kolkata` → `+06:30` DST (proving offsets are never hardcoded).
- `test_new_york_summer_dst_and_winter_std`: Verifies EDT (`-04:00`) vs EST (`-05:00`).
- `test_london_historical_bst_vs_gmt`: Verifies BST (`+01:00`) vs GMT (`+00:00`).
- `test_ketu_exact_opposition_and_dms`: Confirms `+180°` opposition, opposite sign, and matching DMS.
- `test_chart_key_format_determinism_and_sensitivity`: Verifies exact `kundli_...` string format and changes across ayanamsa/altitude.
- `test_nakshatra_and_whole_sign_mapping`: Confirms `0°` = `Ashwini` Pada 1 (`Ketu`) and whole-sign wrapping.
- `test_vimshottari_dasha_balance_and_active_window`: Checks Rohini midpoint balance (`5.0` years remaining, `115.0` total visible years, 9 periods, 1 current period).
- `test_transit_notes_contract`: Verifies `as_of_date`, houses from Lagna/Moon, retrograde mention, and summary text.
- `test_parse_open_meteo_results_filters_invalid_rows`: Ensures out-of-range coordinates and bogus timezones are stripped.
- `test_kundli_request_accepts_place_only_and_rejects_half_coords`: Confirms place-only payloads pass and single lat/lon raises `ValueError`.
- FastAPI integration tests (automatically skipped only if `fastapi`/`httpx`/`pyswisseph` are absent):
  - `test_health_endpoint`
  - `test_kundli_endpoint_matches_contract_and_invariants` (checks every top-level and nested key, `ephe_mode == "remote"`, readable `chart_key`, House 1 cusp == Lagna, 9 planets, Ketu opposition, retrograde flag == `speed_deg_per_day < 0`, determinism, and KP ayanamsa divergence)
  - `test_kundli_rejects_invalid_timezone`

---

## Frontend Components (`src/`)

### Libraries (`src/lib/`)
- **`src/lib/ephemerisEngine.ts`**:
  - Pure TypeScript mirror of the ephemeris engine for instant zero-backend previews (Meeus-inspired planetary longitudes, `Intl.DateTimeFormat` historical IANA timezone solver, Vimshottari Mahadasha/Antardasha timeline, Vedic Drishti aspect hits within `8.0°` orb, deterministic Transit-over-Dasha factor scoring, pure-JS SHA-256 implementation).
  - Exports `KundliContractResponse` matching the exact FastAPI JSON schema, plus:
    - `computeContractChartKey(req)`: Produces the identical readable `kundli_...` key.
    - `toContractResponse(preview, options)`: Converts internal rich preview output into the exact `KundliContractResponse`.
    - `mergeContractIntoPreview(basePreview, contract)`: Hydrates live FastAPI `KundliContractResponse` values back into the visual workbench wheel, tables, and house list.
- **`src/lib/ephemerisEngine.test.ts`**: 10 deterministic `node:test` unit tests verifying timezones, SHA-256 NIST vector, Ketu opposition, retrograde flags, `chart_key`, exact `toContractResponse` schema keys, Vimshottari math, DMS rollover, and request validation.
- **`src/lib/geocoding.ts`**: Browser-side Open-Meteo client mirroring `app/geocoding.py` with `AbortSignal` cancellation, coordinate/altitude clamping, and `Intl` timezone validation.
- **`src/lib/geocoding.test.ts`**: 3 `node:test` unit tests for deduplicated labels, invalid entry filtering, and missing elevation default.

### UI Components (`src/components/` & `src/App.tsx`)
- **`src/App.tsx`**: Sticky 3-zone top bar (`JyotishEphemeris`, primary navigation tabs, `Probe Service` button), mobile tab bar, state for active preset/draft/committed chart, automatic place resolution on submit when in **Auto from place** mode, live `GET /health` and `POST /v1/charts/kundli` fetchers, KPI strip (`Julian Day UT`, `Ayanamsa`, `Lagna`, `Active Vimshottari`), copyable `chart_key` bar, and 4 views (`Workbench`, `Transits`, `API Contract`, `Service Code`).
- **`src/components/presets.ts`**: Verification fixtures (`Delhi 2024 Retro Saturn`, `India 1947 Independence`, `Kolkata 1943 War Time`, `New York 2024 EDT`), `COMMON_TIMEZONES`, `AYANAMSA_OPTIONS`, and `SERVICE_FILES` (raw Vite `?raw` imports from disk so the in-app code viewer always displays live files).
- **`src/components/ChartFormSidebar.tsx`**: Parameter form with **Auto from place | Manual** segmented toggle, **Lookup** button with accessible `role="listbox"` / `role="option"` suggestion menu, read-only coordinate readout + **Edit** shortcut in Auto mode, full editable `IANA Timezone`, `Latitude`, `Longitude`, and `Alt (m)` inputs in Manual mode, ayanamsa selector, optional `transit_at_utc`, and inline validation messages.
- **`src/components/SiderealWheel.tsx`**: Interactive 480×480 SVG Whole-Sign zodiac wheel oriented with Lagna at 9 o'clock, iterative label de-collision (`spreadAngles`), toggleable outer Gochar transit ring, Dasha lord & retrograde color encoding, and hover coordinate readout.
- **`src/components/PlanetsDashaView.tsx`**: Sidereal positions table (Lagna + 9 planets with DMS, decimal longitude, nakshatra/pada/lord, house, daily speed, and motion) plus an expandable Vimshottari Mahadasha/Antardasha accordion.
- **`src/components/TransitsFactorsView.tsx`**: Interactive signal-type filter (`all`, `supportive`, `conflicting`, `activation`) for Transit-over-Dasha factors alongside a full Gochar transit table listing aspects/conjunctions within `8.0°` orb.
- **`src/components/ApiContractView.tsx`**: Live base URL tester (`GET /health`, `POST /v1/charts/kundli`), copyable `cURL` verification command, Express proxy snippet, and formatted Request/Response JSON panels mirroring the exact `KundliContractResponse` contract.
- **`src/components/ServiceCodeView.tsx`**: Repository source browser exposing `app/*.py`, `tests/test_kundli.py`, `requirements.txt`, `.env.example`, `README.md`, and `OPERATIONS_MANUAL.md` with copy and download buttons.

---

## Configuration & Environment Variables

See `.env.example` for the template (no secrets required):

| Variable | Default | Used By | Purpose |
| --- | --- | --- | --- |
| `SWE_EPHE_PATH` | `./ephe` | Python backend | Directory containing Swiss Ephemeris `.se1` files. |
| `JYOTISH_CORS_ORIGINS` | `http://localhost:3000` | Python backend | Comma-separated explicit allowed origins (no wildcard `*`). |
| `PORT` | `8000` | Python backend / docs | TCP port for `uvicorn` when run via process manager or container. |
| `APP_URL` | (runtime-injected) | Hosting platform | Optional public URL of the hosted workbench. |

---

## Swiss Ephemeris `.se1` Files & Fallback Behavior

1. Place the official Swiss Ephemeris files in `./ephe/` (or set `SWE_EPHE_PATH` to an absolute directory):
   - `sepl_18.se1` — Major planets (1800–2399 CE)
   - `semo_18.se1` — Moon (1800–2399 CE)
   - `seas_18.se1` — Optional main asteroids
2. When both `sepl_*.se1` and `semo_*.se1` exist, `resolve_ephe_config()` activates `FLG_SWIEPH | FLG_SIDEREAL | FLG_SPEED` (`swieph` reported by `/health`).
3. If the files are missing—or if a requested natal/transit epoch falls outside the installed file span—the engine falls back automatically to the built-in Moshier analytical ephemeris (`FLG_MOSEPH | FLG_SIDEREAL | FLG_SPEED`, `moseph` reported by `/health` with `(Moshier)` appended to `ephe_version`).

---

## Thread Safety & Concurrency Model

Swiss Ephemeris keeps ephemeris path (`swe.set_ephe_path`), sidereal mode (`swe.set_sid_mode`), and topocentric location (`swe.set_topo`) in process-global C memory.

- Inside each process, `SWE_LOCK` (`threading.Lock`) guards the entire mutation + calculation block in `compute_ephemeris()`.
- For production throughput, scale horizontally with multiple isolated worker processes (e.g., `uvicorn --workers 2` or multiple container replicas) rather than disabling the lock.

---

## Node / Express Integration Example

```ts
const EPHEMERIS_URL = process.env.EPHEMERIS_URL ?? "http://localhost:8000";

app.post("/api/charts/kundli", async (req, res) => {
  const upstream = await fetch(`${EPHEMERIS_URL}/v1/charts/kundli`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req.body),
  });
  const data = await upstream.json();
  res.status(upstream.status).json(data);
});
```

---

## Quick Start

### Python FastAPI Backend (`http://localhost:8000`)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
```

Run Python tests:

```bash
pytest -v tests/test_kundli.py
```

### React / Vite Workbench (`http://localhost:3000`)

```bash
npm install
npm run dev
```

Run TypeScript unit tests, type-check, and production build:

```bash
npx tsx --test src/lib/ephemerisEngine.test.ts src/lib/geocoding.test.ts
npm run lint
npm run build
```

For full local and remote deployment runbooks, see **[OPERATIONS_MANUAL.md](./OPERATIONS_MANUAL.md)**.

---

## Licensing (AGPL-3.0 vs Commercial)

`pyswisseph` and the underlying **Swiss Ephemeris** library by Astrodienst AG are dual-licensed:

- **GNU Affero General Public License v3 (AGPL-3.0):** Free for open-source projects, personal local study, or network services whose complete corresponding source code is disclosed under AGPL-3.0.
- **Commercial / Professional License:** If you deploy JyotishEphemeris inside a closed-source commercial SaaS product or proprietary API without disclosing source under AGPL-3.0, you must purchase a Swiss Ephemeris Professional License from Astrodienst AG (`https://www.astro.com/swisseph/`).
