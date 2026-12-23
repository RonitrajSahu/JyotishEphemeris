"""FastAPI entrypoint for JyotishEphemeris microservice."""

from __future__ import annotations

import os

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import httpx

from .dasha import compute_vimshottari_dasha
from .ephemeris import compute_ephemeris, format_altitude_value, get_ephe_version, resolve_ephe_config
from .geocoding import PlaceNotFoundError, resolve_place, search_places
from .schemas import (
    HealthResponse,
    KundliRequest,
    KundliResponse,
    NativeInfo,
    PlaceSearchResponse,
)
from .transits import analyze_transits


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
    return HealthResponse(
        ok=True,
        ephe_mode=ephe_mode,
        ephe_version=get_ephe_version(ephe_mode),
        ephe_path=ephe_path,
    )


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

    try:
        ephe = compute_ephemeris(
            date_str=payload.date,
            time_str=payload.time,
            tz_name=tz_name,
            latitude=lat,
            longitude=lon,
            altitude=effective_alt,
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
        moon_lon=moon_pos.longitude,
        birth_utc=ephe.natal_utc,
        reference_utc=ephe.transit_utc,
    )
    transits = analyze_transits(
        transit_raw=ephe.transit_raw,
        natal_lagna=ephe.lagna,
        natal_planets=ephe.planets,
        reference_utc=ephe.transit_utc,
    )

    return KundliResponse(
        ephe_mode="remote",
        ephe_version=ephe.ephe_version,
        chart_key=ephe.chart_key,
        calculated_at=ephe.calculated_at,
        utc_datetime=ephe.utc_datetime,
        julian_day_ut=ephe.julian_day_ut,
        ayanamsa=ephe.ayanamsa,
        native=NativeInfo(
            name=payload.name,
            date=payload.date,
            time=payload.time,
            place=place_label,
            latitude=lat,
            longitude=lon,
            altitude=format_altitude_value(effective_alt),
            timezone=tz_name,
        ),
        lagna=ephe.lagna,
        planets=ephe.planets,
        houses=ephe.houses,
        dasha=dasha,
        transits=transits,
    )
