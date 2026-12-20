"""Free, key-less place geocoding via Open-Meteo Geocoding API.

Resolves a place name into geographic latitude, longitude, elevation (altitude in
meters), and IANA timezone identifier.
"""

from __future__ import annotations

from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx

from .schemas import PlaceLookupResult

OPEN_METEO_GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
DEFAULT_TIMEOUT_SEC = 5.0


class PlaceNotFoundError(ValueError):
    """Raised when no matching geographic place is returned."""


def format_place_label(item: dict[str, Any]) -> str:
    parts: list[str] = []
    for key in ("name", "admin1", "country"):
        val = item.get(key)
        if isinstance(val, str) and val.strip():
            cleaned = val.strip()
            if cleaned not in parts:
                parts.append(cleaned)
    return ", ".join(parts) if parts else "Unknown location"


def parse_open_meteo_results(payload: dict[str, Any]) -> list[PlaceLookupResult]:
    raw_items = payload.get("results")
    if not isinstance(raw_items, list):
        return []

    parsed: list[PlaceLookupResult] = []
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        lat = item.get("latitude")
        lon = item.get("longitude")
        tz_raw = item.get("timezone")
        if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)):
            continue
        if not (-90.0 <= float(lat) <= 90.0 and -180.0 <= float(lon) <= 180.0):
            continue
        if not isinstance(tz_raw, str) or not tz_raw.strip():
            continue
        tz_name = tz_raw.strip()
        try:
            ZoneInfo(tz_name)
        except (ZoneInfoNotFoundError, ValueError):
            continue

        elev_raw = item.get("elevation")
        altitude = float(elev_raw) if isinstance(elev_raw, (int, float)) else 0.0
        altitude = max(-500.0, min(10000.0, altitude))

        parsed.append(
            PlaceLookupResult(
                name=str(item.get("name", "")).strip(),
                admin1=str(item.get("admin1")).strip() if item.get("admin1") else None,
                country=str(item.get("country")).strip() if item.get("country") else None,
                country_code=str(item.get("country_code")).strip() if item.get("country_code") else None,
                label=format_place_label(item),
                latitude=round(float(lat), 5),
                longitude=round(float(lon), 5),
                altitude=round(altitude, 1),
                timezone=tz_name,
                source="open-meteo",
            )
        )
    return parsed


def search_places(query: str, count: int = 6) -> list[PlaceLookupResult]:
    cleaned = query.strip()
    if len(cleaned) < 2:
        raise ValueError("Place query must be at least 2 characters.")
    if len(cleaned) > 120:
        raise ValueError("Place query must be 120 characters or fewer.")
    bounded_count = max(1, min(10, int(count)))

    with httpx.Client(timeout=DEFAULT_TIMEOUT_SEC) as client:
        response = client.get(
            OPEN_METEO_GEOCODE_URL,
            params={
                "name": cleaned,
                "count": bounded_count,
                "language": "en",
                "format": "json",
            },
            headers={"Accept": "application/json"},
        )
        response.raise_for_status()
        data = response.json()

    return parse_open_meteo_results(data)


def resolve_place(place_name: str) -> PlaceLookupResult:
    results = search_places(place_name, count=1)
    if not results:
        raise PlaceNotFoundError(f"Could not find coordinates for place: '{place_name}'. Provide latitude, longitude, and timezone manually.")
    return results[0]
