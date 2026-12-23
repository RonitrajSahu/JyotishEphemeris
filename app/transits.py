"""Gochar transit note generation matching the JyotishEphemeris API contract."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from .ephemeris import lon_to_rashi, whole_sign_house
from .schemas import LagnaInfo, PlanetPosition, TransitNote, TransitsInfo


def _ordinal(n: int) -> str:
    if 10 <= (n % 100) <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


def analyze_transits(
    *,
    transit_raw: list[dict[str, Any]],
    natal_lagna: LagnaInfo,
    natal_planets: list[PlanetPosition],
    reference_utc: datetime,
) -> TransitsInfo:
    """Compute concise Gochar transit notes relative to natal Lagna and Moon."""
    moon_pos = next(p for p in natal_planets if p.name == "Moon")
    as_of_date = reference_utc.astimezone(timezone.utc).strftime("%Y-%m-%d")

    notes: list[TransitNote] = []
    for raw in transit_raw:
        name = str(raw["name"])
        lon = float(raw["lon"])
        retrograde = bool(raw["retrograde"])
        r_idx, r_name, _r_sanskrit, _r_lord, _deg = lon_to_rashi(lon)
        h_lagna = whole_sign_house(r_idx, natal_lagna.rashi_index)
        h_moon = whole_sign_house(r_idx, moon_pos.rashi_index)

        motion_phrase = "retrograde " if retrograde and name not in {"Rahu", "Ketu"} else ""
        summary = (
            f"Transit {motion_phrase}{name} activates the {_ordinal(h_lagna)} house axis "
            f"from Lagna ({r_name}, {_ordinal(h_moon)} from Moon)."
        )

        notes.append(
            TransitNote(
                planet=name,
                rashi=r_name,
                house_from_lagna=h_lagna,
                house_from_moon=h_moon,
                retrograde=retrograde,
                summary=summary,
            )
        )

    return TransitsInfo(as_of_date=as_of_date, notes=notes)
