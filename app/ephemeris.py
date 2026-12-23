"""Thread-safe Swiss Ephemeris calculation engine for JyotishEphemeris."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import os
from pathlib import Path
import threading
from typing import Any, Optional, Union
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
)

# Serializes global Swiss Ephemeris C state mutations (set_ephe_path, set_sid_mode, set_topo).
SWE_LOCK = threading.Lock()

HOUSE_SYSTEM_NAME = "whole_sign"

AYANAMSA_LABELS: dict[AyanamsaMode, str] = {
    AyanamsaMode.lahiri: "Lahiri (Chitrapaksha)",
    AyanamsaMode.raman: "B.V. Raman",
    AyanamsaMode.kp: "KP (Krishnamurti)",
    AyanamsaMode.fagan_bradley: "Fagan-Bradley",
    AyanamsaMode.yukteshwar: "Sri Yukteshwar",
}

PLANET_ABBR: dict[str, str] = {
    "Sun": "Su",
    "Moon": "Mo",
    "Mercury": "Me",
    "Venus": "Ve",
    "Mars": "Ma",
    "Jupiter": "Ju",
    "Saturn": "Sa",
    "Rahu": "Ra",
    "Ketu": "Ke",
}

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


def get_ephe_version(ephe_mode: EpheMode) -> str:
    """Return human-readable Swiss Ephemeris version string."""
    if swe is None:
        return "Swiss Ephemeris 2.10.03"
    version = str(getattr(swe, "version", "2.10.03"))
    suffix = " (Moshier)" if ephe_mode == EpheMode.moseph else ""
    return f"Swiss Ephemeris {version}{suffix}"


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


def format_iso_ms(dt: datetime) -> str:
    """Format an aware datetime as ISO-8601 UTC with millisecond precision and Z suffix."""
    return dt.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def format_altitude_value(altitude: float) -> Union[int, float]:
    val = round(float(altitude), 1)
    return int(val) if val.is_integer() else val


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
    date_str: str,
    time_str: str,
    latitude: float,
    longitude: float,
    altitude: float,
    timezone_name: str,
    ayanamsa: str,
) -> str:
    """Build deterministic human-readable chart key matching the API contract.

    Example: kundli_1994-08-15_0942_28.6139_77.2090_216_Asia-Kolkata_lahiri
    """
    hhmm = time_str[:5].replace(":", "")
    tz_slug = timezone_name.strip().replace("/", "-")
    alt_str = str(format_altitude_value(altitude))
    return (
        f"kundli_{date_str}_{hhmm}_"
        f"{float(latitude):.4f}_{float(longitude):.4f}_"
        f"{alt_str}_{tz_slug}_{ayanamsa}"
    )


@dataclass
class EphemerisComputation:
    chart_key: str
    ephe_path: str
    ephe_mode: EpheMode
    ephe_version: str
    calculated_at: str
    utc_datetime: str
    julian_day_ut: float
    ayanamsa: AyanamsaInfo
    lagna: LagnaInfo
    houses: list[HouseInfo]
    planets: list[PlanetPosition]
    transit_raw: list[dict[str, Any]]
    natal_utc: datetime
    transit_utc: datetime


def _derive_ketu_position(rahu: PlanetPosition, lagna_rashi_idx: int) -> PlanetPosition:
    ketu_lon = normalize_deg(rahu.longitude + 180.0)
    r_idx, r_name, _r_sanskrit, _lord, deg_in_rashi = lon_to_rashi(ketu_lon)
    _n_idx, n_name, pada, _n_lord = lon_to_nakshatra(ketu_lon)
    return PlanetPosition(
        id="ketu",
        name="Ketu",
        abbr=PLANET_ABBR["Ketu"],
        longitude=round(ketu_lon, 4),
        rashi_index=r_idx,
        rashi=r_name,
        degree_in_sign=round(deg_in_rashi, 4),
        nakshatra=n_name,
        pada=pada,
        house=whole_sign_house(r_idx, lagna_rashi_idx),
        retrograde=rahu.retrograde,
        speed_deg_per_day=rahu.speed_deg_per_day,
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

    _local_dt, natal_utc, _offset_seconds, _is_dst = local_to_utc(date_str, time_str, tz_name)
    transit_utc = parse_utc_timestamp(transit_at_utc)
    calculated_at = format_iso_ms(datetime.now(timezone.utc))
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
        _ = cusps_raw
        lagna_lon = normalize_deg(float(ascmc[0]))
        lagna_rashi_idx, lagna_rashi, _lagna_sanskrit, _lagna_lord, lagna_deg_in_rashi = lon_to_rashi(lagna_lon)
        _lagna_nak_idx, lagna_nak, lagna_pada, _lagna_nak_lord = lon_to_nakshatra(lagna_lon)

        natal_planets: list[PlanetPosition] = []
        rahu_pos: Optional[PlanetPosition] = None

        for p_name, body_id in get_body_list():
            result, _ret_flags = swe.calc_ut(jd_ut, body_id, calc_flags)
            lon = normalize_deg(float(result[0]))
            speed = float(result[3])
            retrograde = speed < 0.0
            r_idx, r_name, _r_sanskrit, _lord, deg_in_rashi = lon_to_rashi(lon)
            _n_idx, n_name, pada, _n_lord = lon_to_nakshatra(lon)
            pos = PlanetPosition(
                id=p_name.lower(),
                name=p_name,
                abbr=PLANET_ABBR[p_name],
                longitude=round(lon, 4),
                rashi_index=r_idx,
                rashi=r_name,
                degree_in_sign=round(deg_in_rashi, 4),
                nakshatra=n_name,
                pada=pada,
                house=whole_sign_house(r_idx, lagna_rashi_idx),
                retrograde=retrograde,
                speed_deg_per_day=round(speed, 4),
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

    # Whole-Sign houses: House 1 cusp records exact Lagna longitude; Houses 2–12 sit at sign boundaries.
    houses: list[HouseInfo] = []
    for h_num in range(1, 13):
        r_idx = (lagna_rashi_idx + h_num - 1) % 12
        r_name, _r_sanskrit, _r_lord = RASHIS[r_idx]
        cusp_lon = round(lagna_lon, 4) if h_num == 1 else float(r_idx * 30.0)
        houses.append(
            HouseInfo(
                house=h_num,
                rashi_index=r_idx,
                rashi=r_name,
                cusp_longitude=cusp_lon,
            )
        )

    lagna = LagnaInfo(
        longitude=round(lagna_lon, 4),
        rashi_index=lagna_rashi_idx,
        rashi=lagna_rashi,
        nakshatra=lagna_nak,
        pada=lagna_pada,
        degree_in_sign=round(lagna_deg_in_rashi, 4),
    )

    ayanamsa_info = AyanamsaInfo(
        id=ayanamsa_mode,
        label=AYANAMSA_LABELS[ayanamsa_mode],
        value_deg=round(ayanamsa_val, 5),
    )

    chart_key = compute_chart_key(
        date_str=date_str,
        time_str=time_str,
        latitude=latitude,
        longitude=longitude,
        altitude=altitude,
        timezone_name=tz_name,
        ayanamsa=ayanamsa_mode.value,
    )

    return EphemerisComputation(
        chart_key=chart_key,
        ephe_path=ephe_path,
        ephe_mode=effective_mode,
        ephe_version=get_ephe_version(effective_mode),
        calculated_at=calculated_at,
        utc_datetime=format_iso_ms(natal_utc),
        julian_day_ut=round(jd_ut, 6),
        ayanamsa=ayanamsa_info,
        lagna=lagna,
        houses=houses,
        planets=natal_planets,
        transit_raw=transit_raw,
        natal_utc=natal_utc,
        transit_utc=transit_utc,
    )
