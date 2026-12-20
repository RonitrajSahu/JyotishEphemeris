"""Pydantic request and response contracts for JyotishEphemeris."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
import re
from typing import Any, Literal, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_RE = re.compile(r"^\d{2}:\d{2}(:\d{2})?$")


class AyanamsaMode(str, Enum):
    lahiri = "lahiri"
    raman = "raman"
    kp = "kp"
    fagan_bradley = "fagan_bradley"
    yukteshwar = "yukteshwar"


class EpheMode(str, Enum):
    swieph = "swieph"
    moseph = "moseph"


class HealthResponse(BaseModel):
    ok: bool = True
    ephe_mode: EpheMode
    ephe_path: str


class PlaceLookupResult(BaseModel):
    name: str
    admin1: Optional[str] = None
    country: Optional[str] = None
    country_code: Optional[str] = None
    label: str
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    altitude: float = Field(default=0.0, ge=-500.0, le=10000.0)
    timezone: str
    source: str = "open-meteo"


class PlaceSearchResponse(BaseModel):
    query: str
    results: list[PlaceLookupResult]


class KundliRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(..., min_length=1, max_length=120, description="Chart subject name")
    date: str = Field(..., description="Local birth date in YYYY-MM-DD format")
    time: str = Field(..., description="Local birth time in HH:MM or HH:MM:SS (24-hour)")
    place: str = Field(..., min_length=1, max_length=200, description="Place label (used for auto-geocoding if coordinates are omitted)")
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0, description="Geographic latitude in degrees; auto-resolved from place if omitted")
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0, description="Geographic longitude in degrees; auto-resolved from place if omitted")
    altitude: Optional[float] = Field(default=None, ge=-500.0, le=10000.0, description="Elevation in meters; auto-resolved from place when geocoding or defaults to 0")
    timezone: Optional[str] = Field(default=None, min_length=1, max_length=64, description="IANA timezone identifier; auto-resolved from place if omitted")
    ayanamsa: AyanamsaMode = Field(default=AyanamsaMode.lahiri)
    transit_at_utc: Optional[str] = Field(
        default=None,
        description="Optional ISO-8601 UTC timestamp for Gochar transits; defaults to current UTC",
    )

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: str) -> str:
        if not DATE_RE.match(value):
            raise ValueError("date must be formatted as YYYY-MM-DD")
        datetime.strptime(value, "%Y-%m-%d")
        return value

    @field_validator("time")
    @classmethod
    def validate_time(cls, value: str) -> str:
        if not TIME_RE.match(value):
            raise ValueError("time must be formatted as HH:MM or HH:MM:SS")
        fmt = "%H:%M:%S" if len(value) == 8 else "%H:%M"
        datetime.strptime(value, fmt)
        return value

    @field_validator("timezone")
    @classmethod
    def validate_timezone(cls, value: Optional[str]) -> Optional[str]:
        if value is None or value == "":
            return None
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError(f"Unknown IANA timezone: {value}") from exc
        return value

    @model_validator(mode="after")
    def validate_coordinate_pair(self) -> "KundliRequest":
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Provide both latitude and longitude together, or omit both to auto-resolve from place.")
        return self

    @field_validator("transit_at_utc")
    @classmethod
    def validate_transit_utc(cls, value: Optional[str]) -> Optional[str]:
        if value is None or value == "":
            return None
        normalized = value.replace("Z", "+00:00")
        try:
            parsed = datetime.fromisoformat(normalized)
        except ValueError as exc:
            raise ValueError("transit_at_utc must be a valid ISO-8601 timestamp") from exc
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        else:
            parsed = parsed.astimezone(timezone.utc)
        return parsed.isoformat().replace("+00:00", "Z")


class TimeInfo(BaseModel):
    local_iso: str
    utc_iso: str
    timezone: str
    utc_offset: str
    utc_offset_seconds: int
    is_dst: bool
    jd_ut: float
    transit_at_utc: str
    transit_jd_ut: float


class AyanamsaInfo(BaseModel):
    mode: AyanamsaMode
    sid_mode_id: int
    value_deg: float
    value_dms: str


class PlanetPosition(BaseModel):
    name: str
    body_id: Optional[int]
    lon: float
    deg_in_rashi: float
    deg_dms: str
    rashi_index: int
    rashi: str
    rashi_sanskrit: str
    nakshatra_index: int
    nakshatra: str
    pada: int
    nakshatra_lord: str
    house: int
    speed: float
    retrograde: bool
    is_derived: bool = False


class LagnaInfo(BaseModel):
    lon: float
    deg_in_rashi: float
    deg_dms: str
    rashi_index: int
    rashi: str
    rashi_sanskrit: str
    nakshatra_index: int
    nakshatra: str
    pada: int
    nakshatra_lord: str
    house_system: str
    cusps_deg: list[float]


class HouseInfo(BaseModel):
    house: int
    rashi_index: int
    rashi: str
    rashi_sanskrit: str
    lord: str
    cusp_deg: float
    planets: list[str]


class AntardashaPeriod(BaseModel):
    lord: str
    start_utc: str
    end_utc: str
    duration_days: float
    is_active: bool


class MahadashaPeriod(BaseModel):
    lord: str
    start_utc: str
    end_utc: str
    duration_years: float
    is_active: bool
    antardashas: list[AntardashaPeriod]


class DashaInfo(BaseModel):
    system: Literal["vimshottari"] = "vimshottari"
    moon_nakshatra: str
    moon_nakshatra_lord: str
    balance_fraction: float
    balance_years_at_birth: float
    active_mahadasha: Optional[str]
    active_antardasha: Optional[str]
    timeline: list[MahadashaPeriod]


class AspectHit(BaseModel):
    target: str
    aspect_type: str
    natal_lon: float
    transit_lon: float
    orb_deg: float
    exactness_score: float


class TransitPlanet(BaseModel):
    name: str
    lon: float
    deg_in_rashi: float
    deg_dms: str
    rashi_index: int
    rashi: str
    nakshatra: str
    pada: int
    speed: float
    retrograde: bool
    house_from_lagna: int
    house_from_moon: int
    aspects: list[AspectHit]


class TransitFactor(BaseModel):
    id: str
    signal_type: Literal["supportive", "conflicting", "activation", "neutral"]
    category: Literal[
        "lordship_match",
        "double_transit",
        "aspect_link",
        "retrograde_pressure",
        "nodal_axis",
        "house_occupancy",
    ]
    planet: str
    target: str
    score: float
    summary: str
    details: dict[str, Any]


class MetaInfo(BaseModel):
    service: str = "JyotishEphemeris"
    ephe_mode: EpheMode
    ephe_path: str
    house_system: str = "whole_sign"
    node_mode: str = "TRUE_NODE"
    resolved_from_place: bool = False


class KundliResponse(BaseModel):
    chart_key: str
    input: KundliRequest
    meta: MetaInfo
    time: TimeInfo
    ayanamsa: AyanamsaInfo
    lagna: LagnaInfo
    houses: list[HouseInfo]
    planets: list[PlanetPosition]
    dasha: DashaInfo
    transits: list[TransitPlanet]
    transit_factors: list[TransitFactor]
