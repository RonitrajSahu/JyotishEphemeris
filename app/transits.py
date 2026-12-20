"""Gochar transit analysis and deterministic Transit-over-Dasha factoring."""

from __future__ import annotations

from typing import Any

from .ephemeris import (
    RASHIS,
    format_dms,
    lon_to_nakshatra,
    lon_to_rashi,
    whole_sign_house,
)
from .schemas import (
    AspectHit,
    DashaInfo,
    HouseInfo,
    LagnaInfo,
    PlanetPosition,
    TransitFactor,
    TransitPlanet,
)

MAX_ASPECT_ORB = 8.0

# Vedic special full aspects (Drishti) as angular separation and house offset.
SPECIAL_ASPECTS: dict[str, list[tuple[str, float, int]]] = {
    "Mars": [("4th_drishti", 90.0, 4), ("8th_drishti", 210.0, 8)],
    "Jupiter": [("5th_drishti", 120.0, 5), ("9th_drishti", 240.0, 9)],
    "Saturn": [("3rd_drishti", 60.0, 3), ("10th_drishti", 270.0, 10)],
    "Rahu": [("5th_drishti", 120.0, 5), ("9th_drishti", 240.0, 9)],
    "Ketu": [("5th_drishti", 120.0, 5), ("9th_drishti", 240.0, 9)],
}

SIGN_ASPECT_OFFSETS: dict[str, set[int]] = {
    "Sun": {1, 7},
    "Moon": {1, 7},
    "Mercury": {1, 7},
    "Venus": {1, 7},
    "Mars": {1, 4, 7, 8},
    "Jupiter": {1, 5, 7, 9},
    "Saturn": {1, 3, 7, 10},
    "Rahu": {1, 5, 7, 9},
    "Ketu": {1, 5, 7, 9},
}

BENEFICS = {"Jupiter", "Venus"}
MALEFICS = {"Saturn", "Mars", "Rahu", "Ketu"}
KENDRA_TRIKONA = {1, 4, 5, 7, 9, 10}
DUSTHANA = {6, 8, 12}


def angular_diff(a: float, b: float) -> float:
    """Shortest angular separation in degrees [0, 180]."""
    diff = abs((a - b) % 360.0)
    return 360.0 - diff if diff > 180.0 else diff


def directed_sep(from_lon: float, to_lon: float) -> float:
    """Forward zodiac separation from transit planet to target [0, 360)."""
    return (to_lon - from_lon) % 360.0


def find_aspects(transit_name: str, transit_lon: float, targets: list[tuple[str, float]]) -> list[AspectHit]:
    hits: list[AspectHit] = []
    candidates: list[tuple[str, float]] = [
        ("conjunction", 0.0),
        ("7th_drishti", 180.0),
    ]
    for label, angle, _house_off in SPECIAL_ASPECTS.get(transit_name, []):
        candidates.append((label, angle))

    for target_name, natal_lon in targets:
        sep = directed_sep(transit_lon, natal_lon)
        for aspect_label, ideal_angle in candidates:
            orb = min(abs(sep - ideal_angle), 360.0 - abs(sep - ideal_angle))
            if orb <= MAX_ASPECT_ORB:
                exactness = round(max(0.0, 1.0 - (orb / MAX_ASPECT_ORB)), 3)
                hits.append(
                    AspectHit(
                        target=target_name,
                        aspect_type=aspect_label,
                        natal_lon=round(natal_lon, 6),
                        transit_lon=round(transit_lon, 6),
                        orb_deg=round(orb, 3),
                        exactness_score=exactness,
                    )
                )

    hits.sort(key=lambda h: (h.orb_deg, h.target, h.aspect_type))
    return hits


def analyze_transits(
    *,
    transit_raw: list[dict[str, Any]],
    natal_lagna: LagnaInfo,
    natal_planets: list[PlanetPosition],
) -> list[TransitPlanet]:
    moon_pos = next(p for p in natal_planets if p.name == "Moon")
    targets: list[tuple[str, float]] = [("Lagna", natal_lagna.lon)] + [
        (p.name, p.lon) for p in natal_planets
    ]

    enriched: list[TransitPlanet] = []
    for raw in transit_raw:
        lon = float(raw["lon"])
        r_idx, r_name, _r_sanskrit, _r_lord, deg_in_rashi = lon_to_rashi(lon)
        _n_idx, n_name, pada, _n_lord = lon_to_nakshatra(lon)
        hits = find_aspects(raw["name"], lon, targets)
        enriched.append(
            TransitPlanet(
                name=raw["name"],
                lon=round(lon, 6),
                deg_in_rashi=round(deg_in_rashi, 6),
                deg_dms=format_dms(deg_in_rashi),
                rashi_index=r_idx,
                rashi=r_name,
                nakshatra=n_name,
                pada=pada,
                speed=round(float(raw["speed"]), 6),
                retrograde=bool(raw["retrograde"]),
                house_from_lagna=whole_sign_house(r_idx, natal_lagna.rashi_index),
                house_from_moon=whole_sign_house(r_idx, moon_pos.rashi_index),
                aspects=hits,
            )
        )
    return enriched


def _aspected_houses(transit_planet: TransitPlanet) -> set[int]:
    offsets = SIGN_ASPECT_OFFSETS.get(transit_planet.name, {1, 7})
    return {((transit_planet.house_from_lagna - 1 + off - 1) % 12) + 1 for off in offsets}


def score_transit_factors(
    *,
    transits: list[TransitPlanet],
    natal_lagna: LagnaInfo,
    natal_houses: list[HouseInfo],
    natal_planets: list[PlanetPosition],
    dasha: DashaInfo,
) -> list[TransitFactor]:
    """Deterministically score Gochar interactions against active Mahadasha/Antardasha lords."""
    factors: list[TransitFactor] = []
    transit_map = {t.name: t for t in transits}
    natal_map = {p.name: p for p in natal_planets}

    md_lord = dasha.active_mahadasha
    ad_lord = dasha.active_antardasha
    active_lords: list[tuple[str, str, float]] = []
    if md_lord:
        active_lords.append(("Mahadasha", md_lord, 1.0))
    if ad_lord and ad_lord != md_lord:
        active_lords.append(("Antardasha", ad_lord, 0.78))
    elif ad_lord and ad_lord == md_lord:
        active_lords.append(("Mahadasha/Antardasha", md_lord, 1.0))

    # Map lord -> natal houses owned.
    owned_houses: dict[str, list[int]] = {}
    for h in natal_houses:
        owned_houses.setdefault(h.lord, []).append(h.house)

    # 1. Lordship match & direct aspect/conjunction triggers on active dasha lords.
    for role, lord_name, weight in active_lords:
        t_self = transit_map.get(lord_name)
        if t_self is not None:
            if t_self.house_from_lagna in KENDRA_TRIKONA:
                score = round(0.42 * weight, 3)
                factors.append(
                    TransitFactor(
                        id=f"lord_house_{role.lower()}_{lord_name.lower()}",
                        signal_type="supportive",
                        category="house_occupancy",
                        planet=lord_name,
                        target=f"{role} Lord ({lord_name})",
                        score=score,
                        summary=f"Transiting {lord_name} occupies supportive House {t_self.house_from_lagna} ({t_self.rashi}) from Lagna.",
                        details={
                            "role": role,
                            "house_from_lagna": t_self.house_from_lagna,
                            "house_from_moon": t_self.house_from_moon,
                            "rashi": t_self.rashi,
                        },
                    )
                )
            elif t_self.house_from_lagna in DUSTHANA:
                score = round(-0.36 * weight, 3)
                factors.append(
                    TransitFactor(
                        id=f"lord_dusthana_{role.lower()}_{lord_name.lower()}",
                        signal_type="conflicting",
                        category="house_occupancy",
                        planet=lord_name,
                        target=f"{role} Lord ({lord_name})",
                        score=score,
                        summary=f"Transiting {lord_name} moves through Dusthana House {t_self.house_from_lagna} ({t_self.rashi}), creating friction.",
                        details={
                            "role": role,
                            "house_from_lagna": t_self.house_from_lagna,
                            "house_from_moon": t_self.house_from_moon,
                            "rashi": t_self.rashi,
                        },
                    )
                )

            if t_self.retrograde and lord_name not in {"Rahu", "Ketu"}:
                factors.append(
                    TransitFactor(
                        id=f"retro_{role.lower()}_{lord_name.lower()}",
                        signal_type="conflicting",
                        category="retrograde_pressure",
                        planet=lord_name,
                        target=f"{role} Lord ({lord_name})",
                        score=round(-0.22 * weight, 3),
                        summary=f"{role} lord {lord_name} is retrograde in Gochar ({t_self.rashi}), indicating delays or review.",
                        details={"speed": t_self.speed, "rashi": t_self.rashi},
                    )
                )

        # Check owned house transits by Jupiter/Saturn/Mars/Rahu/Ketu.
        for h_num in owned_houses.get(lord_name, []):
            for trigger_name in ("Jupiter", "Saturn", "Mars", "Rahu", "Ketu"):
                t_p = transit_map.get(trigger_name)
                if not t_p or t_p.house_from_lagna != h_num:
                    continue
                is_benefic = trigger_name in BENEFICS
                sign = 1.0 if is_benefic else -0.8
                base = 0.34 if trigger_name in {"Jupiter", "Saturn"} else 0.24
                factors.append(
                    TransitFactor(
                        id=f"lordship_{lord_name.lower()}_{trigger_name.lower()}_h{h_num}",
                        signal_type="supportive" if is_benefic else "activation",
                        category="lordship_match",
                        planet=trigger_name,
                        target=f"House {h_num} (ruled by {role} {lord_name})",
                        score=round(sign * base * weight, 3),
                        summary=f"Transiting {trigger_name} occupies House {h_num} ({t_p.rashi}), ruled by active {role} lord {lord_name}.",
                        details={
                            "owned_house": h_num,
                            "dasha_role": role,
                            "dasha_lord": lord_name,
                            "retrograde": t_p.retrograde,
                        },
                    )
                )

        # Direct aspect/conjunction hits from transiting planets onto natal dasha lord.
        for t_p in transits:
            for hit in t_p.aspects:
                if hit.target != lord_name:
                    continue
                if t_p.name in BENEFICS:
                    sig_type = "supportive"
                    delta = (0.35 + 0.35 * hit.exactness_score) * weight
                elif t_p.name in MALEFICS:
                    sig_type = "conflicting"
                    delta = -(0.30 + 0.32 * hit.exactness_score) * weight
                else:
                    sig_type = "activation"
                    delta = (0.20 + 0.20 * hit.exactness_score) * weight
                factors.append(
                    TransitFactor(
                        id=f"aspect_{t_p.name.lower()}_{hit.aspect_type}_{lord_name.lower()}",
                        signal_type=sig_type,
                        category="nodal_axis" if t_p.name in {"Rahu", "Ketu"} else "aspect_link",
                        planet=t_p.name,
                        target=f"Natal {lord_name} ({role})",
                        score=round(max(-1.0, min(1.0, delta)), 3),
                        summary=f"Transiting {t_p.name} forms {hit.aspect_type.replace('_', ' ')} to natal {role} lord {lord_name} (orb {hit.orb_deg:.2f}°).",
                        details={
                            "aspect_type": hit.aspect_type,
                            "orb_deg": hit.orb_deg,
                            "exactness_score": hit.exactness_score,
                            "transit_retrograde": t_p.retrograde,
                        },
                    )
                )

    # 2. Slow-planet double transit (Jupiter + Saturn acting simultaneously on the same house).
    jup = transit_map.get("Jupiter")
    sat = transit_map.get("Saturn")
    if jup and sat:
        jup_houses = _aspected_houses(jup)
        sat_houses = _aspected_houses(sat)
        shared_houses = sorted(jup_houses & sat_houses)
        active_lord_houses = {
            natal_map[l].house for _, l, _ in active_lords if l in natal_map
        }
        moon_house = natal_map["Moon"].house if "Moon" in natal_map else None

        for h_num in shared_houses:
            r_name = RASHIS[(natal_lagna.rashi_index + h_num - 1) % 12][0]
            hits_active_lord = h_num in active_lord_houses
            hits_key_axis = h_num in {1, 7, 10, moon_house}
            if hits_active_lord or hits_key_axis:
                score = 0.68 if hits_active_lord else 0.44
                why = (
                    "contains an active dasha lord"
                    if hits_active_lord
                    else "activates a cardinal/Moon axis"
                )
                factors.append(
                    TransitFactor(
                        id=f"double_transit_h{h_num}",
                        signal_type="activation",
                        category="double_transit",
                        planet="Jupiter+Saturn",
                        target=f"House {h_num} ({r_name})",
                        score=round(score, 3),
                        summary=f"Double transit: Jupiter (H{jup.house_from_lagna}) and Saturn (H{sat.house_from_lagna}) both influence House {h_num} ({r_name}), which {why}.",
                        details={
                            "house_from_lagna": h_num,
                            "rashi": r_name,
                            "jupiter_house": jup.house_from_lagna,
                            "saturn_house": sat.house_from_lagna,
                            "contains_active_lord": hits_active_lord,
                        },
                    )
                )

    # 3. Nodal axis hits on natal Lagna or Moon.
    for node_name in ("Rahu", "Ketu"):
        t_node = transit_map.get(node_name)
        if not t_node:
            continue
        for hit in t_node.aspects:
            if hit.target in {"Lagna", "Moon"} and hit.aspect_type in {"conjunction", "7th_drishti"}:
                factors.append(
                    TransitFactor(
                        id=f"nodal_{node_name.lower()}_{hit.target.lower()}",
                        signal_type="conflicting" if hit.orb_deg < 4.0 else "activation",
                        category="nodal_axis",
                        planet=node_name,
                        target=f"Natal {hit.target}",
                        score=round(-0.34 if hit.orb_deg < 4.0 else -0.18, 3),
                        summary=f"Nodal trigger: {node_name} makes {hit.aspect_type.replace('_', ' ')} with natal {hit.target} (orb {hit.orb_deg:.2f}°).",
                        details={"orb_deg": hit.orb_deg, "exactness_score": hit.exactness_score},
                    )
                )

    # Deduplicate by id keeping highest absolute score, then sort deterministically.
    dedup: dict[str, TransitFactor] = {}
    for f in factors:
        if f.id not in dedup or abs(f.score) > abs(dedup[f.id].score):
            dedup[f.id] = f

    ordered = sorted(dedup.values(), key=lambda f: (-abs(f.score), f.id))
    return ordered
