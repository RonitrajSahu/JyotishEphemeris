"""FastAPI entrypoint for JyotishEphemeris microservice."""

from __future__ import annotations

import os

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import httpx

from .dasha import compute_vimshottari_dasha
from .ephemeris import HOUSE_SYSTEM_NAME, compute_ephemeris, resolve_ephe_config
from .geocoding import PlaceNotFoundError, resolve_place, search_places
from .schemas import (
    HealthResponse,
    KundliRequest,
    KundliResponse,
    MetaInfo,
    PlaceSearchResponse,
)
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


@app.get("/v1/places/search", response_model=PlaceSearchResponse, tags=["Geocoding"])
def place_search(
    q: str = Query(..., min_length=2, max_length=120, description="City or place name to geocode"),
    count: int = Query(default=6, ge=1, le=10),
) -> PlaceSearchResponse:
    try:
        results = search_places(q, count=count)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Geocoding service is temporarily unreachable.") from exc
    return PlaceSearchResponse(query=q.strip(), results=results)


@app.post("/v1/charts/kundli", response_model=KundliResponse, tags=["Charts"])
def create_kundli(payload: KundliRequest) -> KundliResponse:
    resolved_from_place = False
    lat = payload.latitude
    lon = payload.longitude
    alt = payload.altitude
    tz_name = payload.timezone
    place_label = payload.place

    if lat is None or lon is None or tz_name is None:
        try:
            match = resolve_place(payload.place)
        except PlaceNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=502,
                detail="Geocoding service is unreachable. Supply latitude, longitude, and timezone manually.",
            ) from exc

        resolved_from_place = True
        if lat is None or lon is None:
            lat = match.latitude
            lon = match.longitude
        if alt is None:
            alt = match.altitude
        if tz_name is None:
            tz_name = match.timezone
        if not payload.place.strip():
            place_label = match.label

    effective_alt = 0.0 if alt is None else float(alt)
    effective_payload = payload.model_copy(
        update={
            "place": place_label,
            "latitude": lat,
            "longitude": lon,
            "altitude": effective_alt,
            "timezone": tz_name,
        }
    )

    try:
        ephe = compute_ephemeris(
            date_str=effective_payload.date,
            time_str=effective_payload.time,
            tz_name=tz_name,
            latitude=lat,
            longitude=lon,
            altitude=effective_alt,
            ayanamsa_mode=effective_payload.ayanamsa,
            transit_at_utc=effective_payload.transit_at_utc,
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
        input=effective_payload,
        meta=MetaInfo(
            service="JyotishEphemeris",
            ephe_mode=ephe.ephe_mode,
            ephe_path=ephe.ephe_path,
            house_system=HOUSE_SYSTEM_NAME,
            node_mode="TRUE_NODE",
            resolved_from_place=resolved_from_place,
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
