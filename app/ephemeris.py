"""Thread-safe Swiss Ephemeris calculation engine for JyotishEphemeris."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import threading
from typing import Any, Optional
from zoneinfo import ZoneInfo

try:
    import swisseph as swe  # type: ignore
except ImportError:  # pragma: no cover - allows pure-helper unit tests without C extension
    swe = None  # type: ignore

from .schemas import (
    AyanamsaInfo,
    AyanamsaMode,
    EpheMode,
    HouseInfo,
    LagnaInfo,
    PlanetPosition,
    TimeInfo,
)

# Serializes global Swiss Ephemeris C state mutations (set_ephe_path, set_sid_mode, set_topo).
SWE_LOCK = threading.Lock()

HOUSE_SYSTEM_NAME = "whole_sign"

RASHIS: list[tuple[str, str, str]] = [
    ("Aries", "Mesha", "Mars"),
    ("Taurus", "Vrishabha", "Venus"),
    ("Gemini", "Mithuna", "Mercury"),
    ("Cancer", "Karka", "Moon"),
    ("Leo", "Simha", "Sun"),
    ("Virgo", "Kanya", "Mercury"),
    ("Libra", "Tula", "Venus"),
    ("Scorpio", "Vrishchika", "Mars"),
    ("Sagittarius", "Dhanu", "Jupiter"),
    ("Capricorn", "Makara", "Saturn"),
    ("Aquarius", "Kumbha", "Saturn"),
    ("Pisces", "Meena", "Jupiter"),
]

NAKSHATRAS: list[str] = [
    "Ashwini",
    "Bharani",
    "Krittika",
    "Rohini",
    "Mrigashira",
    "Ardra",
    "Punarvasu",
    "Pushya",
    "Ashlesha",
    "Magha",
    "Purva Phalguni",
    "Uttara Phalguni",
    "Hasta",
    "Chitra",
    "Swati",
    "Vishakha",
    "Anuradha",
    "Jyeshtha",
    "Mula",
    "Purva Ashadha",
    "Uttara Ashadha",
    "Shravana",
    "Dhanishta",
    "Shatabhisha",
    "Purva Bhadrapada",
    "Uttara Bhadrapada",
    "Revati",
]

VIMSHOTTARI_LORDS: list[str] = [
    "Ketu",
    "Venus",
    "Sun",
    "Moon",
    "Mars",
    "Rahu",
    "Jupiter",
    "Saturn",
    "Mercury",
]

def get_ayanamsa_map() -> dict[AyanamsaMode, int]:
    if swe is None:
        return {
            AyanamsaMode.lahiri: 1,
            AyanamsaMode.raman: 3,
            AyanamsaMode.kp: 5,
            AyanamsaMode.fagan_bradley: 0,
            AyanamsaMode.yukteshwar: 7,
        }
    return {
        AyanamsaMode.lahiri: swe.SIDM_LAHIRI,
        AyanamsaMode.raman: swe.SIDM_RAMAN,
        AyanamsaMode.kp: swe.SIDM_KRISHNAMURTI,
        AyanamsaMode.fagan_bradley: swe.SIDM_FAGAN_BRADLEY,
        AyanamsaMode.yukteshwar: swe.SIDM_YUKTESHWAR,
    }


def get_body_list() -> list[tuple[str, int]]:
    if swe is None:
        raise RuntimeError("pyswisseph is not installed. Run: pip install -r requirements.txt")
    return [
        ("Sun", swe.SUN),
        ("Moon", swe.MOON),
        ("Mercury", swe.MERCURY),
        ("Venus", swe.VENUS),
        ("Mars", swe.MARS),
        ("Jupiter", swe.JUPITER),
        ("Saturn", swe.SATURN),
        ("Rahu", swe.TRUE_NODE),
    ]


def normalize_deg(deg: float) -> float:
    val = deg % 360.0
    if val < 0.0:
        val += 360.0
    return val


def format_dms(deg: float) -> str:
    d_total = normalize_deg(deg)
    d = int(d_total)
    m_float = (d_total - d) * 60.0
    m = int(m_float)
    s = (m_float - m) * 60.0
    if round(s, 2) >= 60.0:
        s = 0.0
        m += 1
    if m >= 60:
        m = 0
        d = (d + 1) % 360
    return f"{d:03d}°{m:02d}'{s:05.2f}\""


def lon_to_rashi(lon: float) -> tuple[int, str, str, str, float]:
    n = normalize_deg(lon)
    idx = int(n // 30.0) % 12
    name, sanskrit, lord = RASHIS[idx]
    return idx, name, sanskrit, lord, n - idx * 30.0


def lon_to_nakshatra(lon: float) -> tuple[int, str, int, str]:
    n = normalize_deg(lon)
    nak_span = 360.0 / 27.0
    idx = int(n // nak_span) % 27
    pos_in_nak = n - idx * nak_span
    pada = int(pos_in_nak // (nak_span / 4.0)) + 1
    pada = max(1, min(4, pada))
    lord = VIMSHOTTARI_LORDS[idx % 9]
    return idx, NAKSHATRAS[idx], pada, lord


def whole_sign_house(planet_rashi_idx: int, reference_rashi_idx: int) -> int:
    return ((planet_rashi_idx - reference_rashi_idx) % 12) + 1


def resolve_ephe_config() -> tuple[str, EpheMode]:
    raw_path = os.environ.get("SWE_EPHE_PATH", "./ephe").strip() or "./ephe"
    ephe_path = str(Path(raw_path).expanduser().resolve())
    path_obj = Path(ephe_path)
    if path_obj.is_dir():
        has_planets = any(path_obj.glob("sepl_*.se1"))
        has_moon = any(path_obj.glob("semo_*.se1"))
        if has_planets and has_moon:
            return ephe_path, EpheMode.swieph
    return ephe_path, EpheMode.moseph


def format_utc_offset(offset_seconds: int) -> str:
    sign = "+" if offset_seconds >= 0 else "-"
    abs_sec = abs(offset_seconds)
    hours, rem = divmod(abs_sec, 3600)
    minutes = rem // 60
    return f"{sign}{hours:02d}:{minutes:02d}"


def local_to_utc(date_str: str, time_str: str, tz_name: str) -> tuple[datetime, datetime, int, bool]:
    """Convert local date/time + IANA timezone via zoneinfo into aware UTC datetime."""
    if len(time_str) == 5:
        time_str = f"{time_str}:00"
    naive = datetime.strptime(f"{date_str} {time_str}", "%Y-%m-%d %H:%M:%S")
    tz = ZoneInfo(tz_name)
    local_dt = naive.replace(tzinfo=tz, fold=0)
    utc_dt = local_dt.astimezone(timezone.utc)
    offset = local_dt.utcoffset()
    dst = local_dt.dst()
    offset_seconds = int(offset.total_seconds()) if offset is not None else 0
    is_dst = bool(dst is not None and dst.total_seconds() != 0)
    return local_dt, utc_dt, offset_seconds, is_dst


def parse_utc_timestamp(transit_at_utc: Optional[str]) -> datetime:
    if not transit_at_utc:
        return datetime.now(timezone.utc)
    normalized = transit_at_utc.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def datetime_to_jd_ut(utc_dt: datetime) -> float:
    """Convert aware UTC datetime to Julian Day UT (using swe.julday when available)."""
    utc = utc_dt.astimezone(timezone.utc)
    ut_hour = utc.hour + utc.minute / 60.0 + utc.second / 3600.0 + utc.microsecond / 3_600_000_000.0
    if swe is not None:
        return float(swe.julday(utc.year, utc.month, utc.day, ut_hour, swe.GREG_CAL))
    # Pure-Python Meeus Gregorian-to-JD fallback for test environments without pyswisseph.
    y, m = utc.year, utc.month
    if m <= 2:
        y -= 1
        m += 12
    a = y // 100
    b = 2 - a + (a // 4)
    day_frac = utc.day + ut_hour / 24.0
    return float(int(365.25 * (y + 4716)) + int(30.6001 * (m + 1)) + day_frac + b - 1524.5)


def compute_chart_key(
    jd_ut: float,
    latitude: float,
    longitude: float,
    altitude: float,
    ayanamsa: str,
    house_system: str,
    ephe_mode: str,
) -> str:
    payload = {
        "jd_ut": round(float(jd_ut), 8),
        "lat": round(float(latitude), 6),
        "lon": round(float(longitude), 6),
        "altitude": round(float(altitude), 2),
        "ayanamsa": str(ayanamsa),
        "house_system": str(house_system),
        "ephe_mode": str(ephe_mode),
    }
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


@dataclass
class EphemerisComputation:
    chart_key: str
    ephe_path: str
    ephe_mode: EpheMode
    time: TimeInfo
    ayanamsa: AyanamsaInfo
    lagna: LagnaInfo
    houses: list[HouseInfo]
    planets: list[PlanetPosition]
    transit_raw: list[dict[str, Any]]
    natal_utc: datetime
    transit_utc: datetime


def _derive_ketu_position(rahu: PlanetPosition, lagna_rashi_idx: int) -> PlanetPosition:
    ketu_lon = normalize_deg(rahu.lon + 180.0)
    r_idx, r_name, r_sanskrit, _lord, deg_in_rashi = lon_to_rashi(ketu_lon)
    n_idx, n_name, pada, n_lord = lon_to_nakshatra(ketu_lon)
    return PlanetPosition(
        name="Ketu",
        body_id=None,
        lon=round(ketu_lon, 6),
        deg_in_rashi=round(deg_in_rashi, 6),
        deg_dms=format_dms(deg_in_rashi),
        rashi_index=r_idx,
        rashi=r_name,
        rashi_sanskrit=r_sanskrit,
        nakshatra_index=n_idx,
        nakshatra=n_name,
        pada=pada,
        nakshatra_lord=n_lord,
        house=whole_sign_house(r_idx, lagna_rashi_idx),
        speed=rahu.speed,
        retrograde=rahu.retrograde,
        is_derived=True,
    )


def compute_ephemeris(
    *,
    date_str: str,
    time_str: str,
    tz_name: str,
    latitude: float,
    longitude: float,
    altitude: float,
    ayanamsa_mode: AyanamsaMode,
    transit_at_utc: Optional[str] = None,
) -> EphemerisComputation:
    """Compute natal chart, ayanamsa, Lagna/houses, planets, and raw transit longitudes."""
    if swe is None:
        raise RuntimeError(
            "pyswisseph is not installed in this environment. Install dependencies from requirements.txt."
        )

    local_dt, natal_utc, offset_seconds, is_dst = local_to_utc(date_str, time_str, tz_name)
    transit_utc = parse_utc_timestamp(transit_at_utc)
    ephe_path, configured_mode = resolve_ephe_config()
    sid_mode_id = get_ayanamsa_map()[ayanamsa_mode]

    with SWE_LOCK:
        swe.set_ephe_path(ephe_path)
        swe.set_sid_mode(sid_mode_id, 0.0, 0.0)
        swe.set_topo(longitude, latitude, altitude)

        jd_ut = datetime_to_jd_ut(natal_utc)
        transit_jd_ut = datetime_to_jd_ut(transit_utc)

        effective_mode = configured_mode
        base_flag = swe.FLG_SWIEPH if configured_mode == EpheMode.swieph else swe.FLG_MOSEPH
        calc_flags = base_flag | swe.FLG_SIDEREAL | swe.FLG_SPEED

        # Verify swieph availability on requested epoch; gracefully fall back to moseph if out of range.
        try:
            swe.calc_ut(jd_ut, swe.SUN, calc_flags)
            swe.calc_ut(transit_jd_ut, swe.SUN, calc_flags)
        except swe.Error:
            effective_mode = EpheMode.moseph
            calc_flags = swe.FLG_MOSEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED

        ayanamsa_val = float(swe.get_ayanamsa_ut(jd_ut))

        cusps_raw, ascmc = swe.houses_ex(jd_ut, latitude, longitude, b"W", swe.FLG_SIDEREAL)
        lagna_lon = normalize_deg(float(ascmc[0]))
        lagna_rashi_idx, lagna_rashi, lagna_sanskrit, _lagna_lord, lagna_deg_in_rashi = lon_to_rashi(lagna_lon)
        lagna_nak_idx, lagna_nak, lagna_pada, lagna_nak_lord = lon_to_nakshatra(lagna_lon)

        # Normalize Whole-Sign cusps cleanly to 0° of each sign starting at Lagna sign.
        cusps_deg = [round(((lagna_rashi_idx + i) % 12) * 30.0, 6) for i in range(12)]
        _ = cusps_raw  # houses_ex validates topocentric sidereal house math

        natal_planets: list[PlanetPosition] = []
        rahu_pos: Optional[PlanetPosition] = None

        for p_name, body_id in get_body_list():
            result, _ret_flags = swe.calc_ut(jd_ut, body_id, calc_flags)
            lon = normalize_deg(float(result[0]))
            speed = float(result[3])
            retrograde = speed < 0.0
            r_idx, r_name, r_sanskrit, _lord, deg_in_rashi = lon_to_rashi(lon)
            n_idx, n_name, pada, n_lord = lon_to_nakshatra(lon)
            pos = PlanetPosition(
                name=p_name,
                body_id=int(body_id),
                lon=round(lon, 6),
                deg_in_rashi=round(deg_in_rashi, 6),
                deg_dms=format_dms(deg_in_rashi),
                rashi_index=r_idx,
                rashi=r_name,
                rashi_sanskrit=r_sanskrit,
                nakshatra_index=n_idx,
                nakshatra=n_name,
                pada=pada,
                nakshatra_lord=n_lord,
                house=whole_sign_house(r_idx, lagna_rashi_idx),
                speed=round(speed, 6),
                retrograde=retrograde,
                is_derived=False,
            )
            natal_planets.append(pos)
            if p_name == "Rahu":
                rahu_pos = pos

        if rahu_pos is not None:
            natal_planets.append(_derive_ketu_position(rahu_pos, lagna_rashi_idx))

        # Compute Gochar raw transit positions using identical sidereal mode & flags.
        transit_raw: list[dict[str, Any]] = []
        rahu_t_raw: Optional[dict[str, Any]] = None
        for p_name, body_id in get_body_list():
            result, _ret_flags = swe.calc_ut(transit_jd_ut, body_id, calc_flags)
            lon = normalize_deg(float(result[0]))
            speed = float(result[3])
            entry = {
                "name": p_name,
                "lon": round(lon, 6),
                "speed": round(speed, 6),
                "retrograde": speed < 0.0,
            }
            transit_raw.append(entry)
            if p_name == "Rahu":
                rahu_t_raw = entry

        if rahu_t_raw is not None:
            transit_raw.append(
                {
                    "name": "Ketu",
                    "lon": round(normalize_deg(rahu_t_raw["lon"] + 180.0), 6),
                    "speed": rahu_t_raw["speed"],
                    "retrograde": rahu_t_raw["retrograde"],
                }
            )

    # Build Whole-Sign house occupancy map.
    houses: list[HouseInfo] = []
    for h_num in range(1, 13):
        r_idx = (lagna_rashi_idx + h_num - 1) % 12
        r_name, r_sanskrit, r_lord = RASHIS[r_idx]
        occupants = [p.name for p in natal_planets if p.house == h_num]
        houses.append(
            HouseInfo(
                house=h_num,
                rashi_index=r_idx,
                rashi=r_name,
                rashi_sanskrit=r_sanskrit,
                lord=r_lord,
                cusp_deg=float(r_idx * 30.0),
                planets=occupants,
            )
        )

    lagna = LagnaInfo(
        lon=round(lagna_lon, 6),
        deg_in_rashi=round(lagna_deg_in_rashi, 6),
        deg_dms=format_dms(lagna_deg_in_rashi),
        rashi_index=lagna_rashi_idx,
        rashi=lagna_rashi,
        rashi_sanskrit=lagna_sanskrit,
        nakshatra_index=lagna_nak_idx,
        nakshatra=lagna_nak,
        pada=lagna_pada,
        nakshatra_lord=lagna_nak_lord,
        house_system=HOUSE_SYSTEM_NAME,
        cusps_deg=cusps_deg,
    )

    ayanamsa_info = AyanamsaInfo(
        mode=ayanamsa_mode,
        sid_mode_id=int(sid_mode_id),
        value_deg=round(ayanamsa_val, 6),
        value_dms=format_dms(ayanamsa_val),
    )

    time_info = TimeInfo(
        local_iso=local_dt.isoformat(),
        utc_iso=natal_utc.isoformat().replace("+00:00", "Z"),
        timezone=tz_name,
        utc_offset=format_utc_offset(offset_seconds),
        utc_offset_seconds=offset_seconds,
        is_dst=is_dst,
        jd_ut=round(jd_ut, 8),
        transit_at_utc=transit_utc.isoformat().replace("+00:00", "Z"),
        transit_jd_ut=round(transit_jd_ut, 8),
    )

    chart_key = compute_chart_key(
        jd_ut=jd_ut,
        latitude=latitude,
        longitude=longitude,
        altitude=altitude,
        ayanamsa=ayanamsa_mode.value,
        house_system=HOUSE_SYSTEM_NAME,
        ephe_mode=effective_mode.value,
    )

    return EphemerisComputation(
        chart_key=chart_key,
        ephe_path=ephe_path,
        ephe_mode=effective_mode,
        time=time_info,
        ayanamsa=ayanamsa_info,
        lagna=lagna,
        houses=houses,
        planets=natal_planets,
        transit_raw=transit_raw,
        natal_utc=natal_utc,
        transit_utc=transit_utc,
    )
