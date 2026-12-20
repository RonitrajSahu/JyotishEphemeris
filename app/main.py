"""FastAPI entrypoint for JyotishEphemeris microservice."""

from __future__ import annotations

import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .dasha import compute_vimshottari_dasha
from .ephemeris import HOUSE_SYSTEM_NAME, compute_ephemeris, resolve_ephe_config
from .schemas import HealthResponse, KundliRequest, KundliResponse, MetaInfo
from .transits import analyze_transits, score_transit_factors


def _allowed_origins() -> list[str]:
    raw = os.environ.get("JYOTISH_CORS_ORIGINS", "http://localhost:3000")
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    # Never emit wildcard CORS on this service; default explicitly to localhost:3000.
    return origins or ["http://localhost:3000"]


app = FastAPI(
    title="JyotishEphemeris",
    description="Thread-safe Swiss Ephemeris microservice for sidereal Vedic charts, Vimshottari dashas, and Gochar transits.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health() -> HealthResponse:
    ephe_path, ephe_mode = resolve_ephe_config()
    return HealthResponse(ok=True, ephe_mode=ephe_mode, ephe_path=ephe_path)


@app.post("/v1/charts/kundli", response_model=KundliResponse, tags=["Charts"])
def create_kundli(payload: KundliRequest) -> KundliResponse:
    try:
        ephe = compute_ephemeris(
            date_str=payload.date,
            time_str=payload.time,
            tz_name=payload.timezone,
            latitude=payload.latitude,
            longitude=payload.longitude,
            altitude=payload.altitude,
            ayanamsa_mode=payload.ayanamsa,
            transit_at_utc=payload.transit_at_utc,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:  # pragma: no cover - defensive runtime boundary
        raise HTTPException(status_code=500, detail="Ephemeris calculation failed.") from exc

    moon_pos = next(p for p in ephe.planets if p.name == "Moon")
    dasha = compute_vimshottari_dasha(
        moon_lon=moon_pos.lon,
        birth_utc=ephe.natal_utc,
        reference_utc=ephe.transit_utc,
    )
    transits = analyze_transits(
        transit_raw=ephe.transit_raw,
        natal_lagna=ephe.lagna,
        natal_planets=ephe.planets,
    )
    transit_factors = score_transit_factors(
        transits=transits,
        natal_lagna=ephe.lagna,
        natal_houses=ephe.houses,
        natal_planets=ephe.planets,
        dasha=dasha,
    )

    return KundliResponse(
        chart_key=ephe.chart_key,
        input=payload,
        meta=MetaInfo(
            service="JyotishEphemeris",
            ephe_mode=ephe.ephe_mode,
            ephe_path=ephe.ephe_path,
            house_system=HOUSE_SYSTEM_NAME,
            node_mode="TRUE_NODE",
        ),
        time=ephe.time,
        ayanamsa=ephe.ayanamsa,
        lagna=ephe.lagna,
        houses=ephe.houses,
        planets=ephe.planets,
        dasha=dasha,
        transits=transits,
        transit_factors=transit_factors,
    )
