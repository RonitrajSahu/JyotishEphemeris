"""Pytest fixture tests for JyotishEphemeris.

Covers:
- Historical IST conversion (both modern +05:30 and wartime +06:30 in 1943)
- Historical DST conversion (America/New_York EDT vs EST)
- Ketu opposition invariant ((Rahu + 180°) % 360 == Ketu)
- Retrograde flag accuracy (retrograde == speed < 0)
- Deterministic chart_key SHA-256 hashing across ayanamsas & altitudes
- Vimshottari Mahadasha/Antardasha timeline integrity
- Transit-over-Dasha double transit & conflicting signal scoring
- FastAPI endpoint contracts (/health, /v1/charts/kundli) when deps are installed
"""

from __future__ import annotations

from datetime import datetime, timezone
import math
import pytest

from app.dasha import TOTAL_VIMSHOTTARI_YEARS, compute_vimshottari_dasha
from app.ephemeris import (
    compute_chart_key,
    datetime_to_jd_ut,
    format_dms,
    local_to_utc,
    lon_to_nakshatra,
    lon_to_rashi,
    normalize_deg,
    swe,
    whole_sign_house,
)
from app.geocoding import parse_open_meteo_results
from app.schemas import AyanamsaMode, HouseInfo, KundliRequest, LagnaInfo, PlanetPosition
from app.transits import analyze_transits, score_transit_factors

HAS_FASTAPI = True
try:
    from fastapi.testclient import TestClient
    from app.main import app as fastapi_app
except ImportError:
    HAS_FASTAPI = False
    TestClient = None  # type: ignore
    fastapi_app = None  # type: ignore


# ---------------------------------------------------------------------------
# Historical IST & DST timezone conversion fixtures
# ---------------------------------------------------------------------------

def test_india_independence_ist_1947() -> None:
    """1947-08-15 00:00:00 Asia/Kolkata must convert to 1947-08-14T18:30:00Z."""
    _local_dt, utc_dt, offset_sec, is_dst = local_to_utc("1947-08-15", "00:00:00", "Asia/Kolkata")
    assert offset_sec == 5 * 3600 + 30 * 60
    assert is_dst is False
    assert utc_dt.isoformat() == "1947-08-14T18:30:00+00:00"


def test_india_wartime_ist_1943_not_hardcoded() -> None:
    """1943-05-01 12:00:00 Asia/Kolkata observed +06:30 (War Time), proving +05:30 is not hardcoded."""
    _local_dt, utc_dt, offset_sec, is_dst = local_to_utc("1943-05-01", "12:00", "Asia/Kolkata")
    assert offset_sec == 6 * 3600 + 30 * 60
    assert is_dst is True
    assert utc_dt.isoformat() == "1943-05-01T05:30:00+00:00"


def test_new_york_summer_dst_and_winter_std() -> None:
    """America/New_York switches cleanly between EDT (-04:00) and EST (-05:00)."""
    _l1, summer_utc, summer_off, summer_dst = local_to_utc("2024-07-04", "12:00", "America/New_York")
    assert summer_off == -4 * 3600
    assert summer_dst is True
    assert summer_utc.isoformat() == "2024-07-04T16:00:00+00:00"

    _l2, winter_utc, winter_off, winter_dst = local_to_utc("2024-01-15", "12:00", "America/New_York")
    assert winter_off == -5 * 3600
    assert winter_dst is False
    assert winter_utc.isoformat() == "2024-01-15T17:00:00+00:00"


def test_london_historical_bst_vs_gmt() -> None:
    _l1, bst_utc, bst_off, bst_dst = local_to_utc("1995-06-21", "10:30:00", "Europe/London")
    assert bst_off == 3600
    assert bst_dst is True
    assert bst_utc.isoformat() == "1995-06-21T09:30:00+00:00"

    _l2, gmt_utc, gmt_off, gmt_dst = local_to_utc("1995-12-21", "10:30:00", "Europe/London")
    assert gmt_off == 0
    assert gmt_dst is False
    assert gmt_utc.isoformat() == "1995-12-21T10:30:00+00:00"


# ---------------------------------------------------------------------------
# Pure astronomical helper invariants
# ---------------------------------------------------------------------------

def test_ketu_exact_opposition_and_dms() -> None:
    rahu_lon = 352.456789
    ketu_lon = normalize_deg(rahu_lon + 180.0)
    assert math.isclose(ketu_lon, 172.456789, abs_tol=1e-9)

    r_idx, r_name, _rs, _rl, deg_in_r = lon_to_rashi(rahu_lon)
    k_idx, k_name, _ks, _kl, deg_in_k = lon_to_rashi(ketu_lon)
    assert (k_idx - r_idx) % 12 == 6
    assert r_name == "Pisces"
    assert k_name == "Virgo"
    assert format_dms(deg_in_r) == format_dms(deg_in_k)


def test_chart_key_determinism_and_sensitivity() -> None:
    jd = datetime_to_jd_ut(datetime(1990, 5, 15, 6, 30, tzinfo=timezone.utc))
    k1 = compute_chart_key(jd, 28.6139, 77.2090, 216.0, "lahiri", "whole_sign", "moseph")
    k2 = compute_chart_key(jd, 28.6139, 77.2090, 216.0, "lahiri", "whole_sign", "moseph")
    k_kp = compute_chart_key(jd, 28.6139, 77.2090, 216.0, "kp", "whole_sign", "moseph")
    k_alt = compute_chart_key(jd, 28.6139, 77.2090, 500.0, "lahiri", "whole_sign", "moseph")
    k_mode = compute_chart_key(jd, 28.6139, 77.2090, 216.0, "lahiri", "whole_sign", "swieph")

    assert len(k1) == 64
    assert k1 == k2
    assert len({k1, k_kp, k_alt, k_mode}) == 4


def test_nakshatra_and_whole_sign_mapping() -> None:
    idx, name, pada, lord = lon_to_nakshatra(0.0)
    assert (idx, name, pada, lord) == (0, "Ashwini", 1, "Ketu")

    assert whole_sign_house(0, 0) == 1
    assert whole_sign_house(11, 0) == 12
    assert whole_sign_house(1, 3) == 11


def test_vimshottari_dasha_balance_and_active_window() -> None:
    birth = datetime(1990, 1, 1, 0, 0, tzinfo=timezone.utc)
    ref = datetime(2026, 6, 15, 0, 0, tzinfo=timezone.utc)
    # Moon halfway through Rohini (nak index 3, span 40°..53°20', lord Moon, 10 years).
    moon_lon = 40.0 + (360.0 / 27.0) * 0.5
    dasha = compute_vimshottari_dasha(moon_lon, birth, ref)

    assert dasha.moon_nakshatra == "Rohini"
    assert dasha.moon_nakshatra_lord == "Moon"
    assert math.isclose(dasha.balance_fraction, 0.5, abs_tol=1e-5)
    assert math.isclose(dasha.balance_years_at_birth, 5.0, abs_tol=1e-4)
    assert len(dasha.timeline) == 9
    total_yrs = sum(m.duration_years for m in dasha.timeline)
    assert math.isclose(total_yrs, TOTAL_VIMSHOTTARI_YEARS - 5.0, abs_tol=1e-2)
    assert dasha.active_mahadasha is not None
    assert dasha.active_antardasha is not None


def test_double_transit_and_retrograde_factor_scoring() -> None:
    lagna = LagnaInfo(
        lon=10.0,
        deg_in_rashi=10.0,
        deg_dms="010°00'00.00\"",
        rashi_index=0,
        rashi="Aries",
        rashi_sanskrit="Mesha",
        nakshatra_index=0,
        nakshatra="Ashwini",
        pada=4,
        nakshatra_lord="Ketu",
        house_system="whole_sign",
        cusps_deg=[i * 30.0 for i in range(12)],
    )
    natal_planets = [
        PlanetPosition(
            name="Moon",
            body_id=1,
            lon=100.0,
            deg_in_rashi=10.0,
            deg_dms="010°00'00.00\"",
            rashi_index=3,
            rashi="Cancer",
            rashi_sanskrit="Karka",
            nakshatra_index=7,
            nakshatra="Pushya",
            pada=3,
            nakshatra_lord="Saturn",
            house=4,
            speed=13.1,
            retrograde=False,
        ),
        PlanetPosition(
            name="Saturn",
            body_id=6,
            lon=12.0,
            deg_in_rashi=12.0,
            deg_dms="012°00'00.00\"",
            rashi_index=0,
            rashi="Aries",
            rashi_sanskrit="Mesha",
            nakshatra_index=0,
            nakshatra="Ashwini",
            pada=4,
            nakshatra_lord="Ketu",
            house=1,
            speed=-0.04,
            retrograde=True,
        ),
    ]
    houses = [
        HouseInfo(
            house=i + 1,
            rashi_index=i,
            rashi=["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"][i],
            rashi_sanskrit="",
            lord=["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"][i],
            cusp_deg=float(i * 30),
            planets=[],
        )
        for i in range(12)
    ]
    # Jupiter in Leo (H5) aspects Aries (H1) via 9th drishti; Saturn retrograde in Aries (H1) activates H1!
    transit_raw = [
        {"name": "Jupiter", "lon": 131.5, "speed": 0.12, "retrograde": False},
        {"name": "Saturn", "lon": 11.8, "speed": -0.05, "retrograde": True},
        {"name": "Rahu", "lon": 100.5, "speed": -0.053, "retrograde": True},
        {"name": "Ketu", "lon": 280.5, "speed": -0.053, "retrograde": True},
    ]
    dasha = compute_vimshottari_dasha(
        moon_lon=100.0,
        birth_utc=datetime(1995, 1, 1, tzinfo=timezone.utc),
        reference_utc=datetime(2005, 1, 1, tzinfo=timezone.utc),
    )
    transits = analyze_transits(transit_raw=transit_raw, natal_lagna=lagna, natal_planets=natal_planets)
    sat_t = next(t for t in transits if t.name == "Saturn")
    assert sat_t.retrograde is True
    assert sat_t.house_from_lagna == 1

    factors = score_transit_factors(
        transits=transits,
        natal_lagna=lagna,
        natal_houses=houses,
        natal_planets=natal_planets,
        dasha=dasha,
    )
    categories = {f.category for f in factors}
    assert "double_transit" in categories
    assert "nodal_axis" in categories


# ---------------------------------------------------------------------------
# End-to-end FastAPI + Swiss Ephemeris tests (skipped if optional deps absent)
# ---------------------------------------------------------------------------

@pytest.mark.skipif(not HAS_FASTAPI or swe is None, reason="Requires fastapi, httpx, and pyswisseph")
def test_health_endpoint() -> None:
    client = TestClient(fastapi_app)
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["ephe_mode"] in {"swieph", "moseph"}
    assert isinstance(body["ephe_path"], str) and len(body["ephe_path"]) > 0


@pytest.mark.skipif(not HAS_FASTAPI or swe is None, reason="Requires fastapi, httpx, and pyswisseph")
def test_kundli_endpoint_ketu_opposition_and_retrograde() -> None:
    client = TestClient(fastapi_app)
    payload = {
        "name": "Retrograde Saturn Fixture",
        "date": "2024-08-15",
        "time": "14:30:00",
        "place": "New Delhi, India",
        "latitude": 28.6139,
        "longitude": 77.2090,
        "altitude": 216,
        "timezone": "Asia/Kolkata",
        "ayanamsa": "lahiri",
        "transit_at_utc": "2026-12-20T12:00:00Z",
    }
    r1 = client.post("/v1/charts/kundli", json=payload)
    assert r1.status_code == 200
    data = r1.json()

    assert data["time"]["utc_iso"] == "2024-08-15T09:00:00Z"
    assert data["time"]["utc_offset"] == "+05:30"
    assert len(data["chart_key"]) == 64

    planets = {p["name"]: p for p in data["planets"]}
    assert set(planets.keys()) == {
        "Sun",
        "Moon",
        "Mercury",
        "Venus",
        "Mars",
        "Jupiter",
        "Saturn",
        "Rahu",
        "Ketu",
    }

    # Exact Ketu opposition invariant.
    rahu = planets["Rahu"]
    ketu = planets["Ketu"]
    expected_ketu = (rahu["lon"] + 180.0) % 360.0
    assert math.isclose(ketu["lon"], expected_ketu, abs_tol=1e-5)
    assert ketu["is_derived"] is True
    assert ketu["retrograde"] == rahu["retrograde"]

    # Every planet's retrograde flag matches sign of speed.
    for p in planets.values():
        assert p["retrograde"] == (p["speed"] < 0.0)

    # August 2024 had retrograde Saturn and Mercury.
    assert planets["Saturn"]["retrograde"] is True
    assert planets["Mercury"]["retrograde"] is True

    # Determinism check & ayanamsa sensitivity.
    r2 = client.post("/v1/charts/kundli", json=payload)
    assert r2.json()["chart_key"] == data["chart_key"]

    kp_payload = {**payload, "ayanamsa": "kp"}
    r_kp = client.post("/v1/charts/kundli", json=kp_payload)
    assert r_kp.status_code == 200
    assert r_kp.json()["chart_key"] != data["chart_key"]
    assert not math.isclose(
        r_kp.json()["ayanamsa"]["value_deg"],
        data["ayanamsa"]["value_deg"],
        abs_tol=1e-4,
    )


@pytest.mark.skipif(not HAS_FASTAPI or swe is None, reason="Requires fastapi, httpx, and pyswisseph")
def test_kundli_rejects_invalid_timezone() -> None:
    client = TestClient(fastapi_app)
    resp = client.post(
        "/v1/charts/kundli",
        json={
            "name": "Bad TZ",
            "date": "2024-01-01",
            "time": "12:00",
            "place": "Nowhere",
            "latitude": 0.0,
            "longitude": 0.0,
            "timezone": "Mars/Olympus_Mons",
            "ayanamsa": "lahiri",
        },
    )
    assert resp.status_code == 422


def test_parse_open_meteo_results_filters_invalid_rows() -> None:
    payload = {
        "results": [
            {
                "name": "Varanasi",
                "admin1": "Uttar Pradesh",
                "country": "India",
                "country_code": "IN",
                "latitude": 25.31668,
                "longitude": 83.01041,
                "elevation": 86.0,
                "timezone": "Asia/Kolkata",
            },
            {
                "name": "Invalid Coords",
                "latitude": 200.0,
                "longitude": 10.0,
                "timezone": "Asia/Kolkata",
            },
            {
                "name": "Invalid TZ",
                "latitude": 20.0,
                "longitude": 70.0,
                "timezone": "Mars/Olympus_Mons",
            },
        ]
    }
    parsed = parse_open_meteo_results(payload)
    assert len(parsed) == 1
    assert parsed[0].label == "Varanasi, Uttar Pradesh, India"
    assert math.isclose(parsed[0].latitude, 25.31668, abs_tol=1e-5)
    assert math.isclose(parsed[0].longitude, 83.01041, abs_tol=1e-5)
    assert math.isclose(parsed[0].altitude, 86.0, abs_tol=0.1)
    assert parsed[0].timezone == "Asia/Kolkata"


def test_kundli_request_accepts_place_only_and_rejects_half_coords() -> None:
    req = KundliRequest(
        name="Auto Place",
        date="1996-05-15",
        time="08:30",
        place="Varanasi, India",
    )
    assert req.latitude is None
    assert req.longitude is None
    assert req.altitude is None
    assert req.timezone is None

    with pytest.raises(ValueError):
        KundliRequest(
            name="Half Coords",
            date="1996-05-15",
            time="08:30",
            place="Varanasi, India",
            latitude=25.3167,
        )

