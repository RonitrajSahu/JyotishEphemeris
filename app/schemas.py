"""Pydantic request and response contracts for JyotishEphemeris."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
import re
from typing import Literal, Optional, Union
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
    ephe_version: str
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


class AyanamsaInfo(BaseModel):
    id: AyanamsaMode
    label: str
    value_deg: float


class NativeInfo(BaseModel):
    name: str
    date: str
    time: str
    place: str
    latitude: float
    longitude: float
    altitude: Union[int, float]
    timezone: str


class LagnaInfo(BaseModel):
    longitude: float
    rashi_index: int
    rashi: str
    nakshatra: str
    pada: int
    degree_in_sign: float


class PlanetPosition(BaseModel):
    id: str
    name: str
    abbr: str
    longitude: float
    rashi_index: int
    rashi: str
    degree_in_sign: float
    nakshatra: str
    pada: int
    house: int
    retrograde: bool
    speed_deg_per_day: float


class HouseInfo(BaseModel):
    house: int
    rashi_index: int
    rashi: str
    cusp_longitude: float


class DashaPeriodWindow(BaseModel):
    lord: str
    start_date: str
    end_date: str


class MahadashaTimelineItem(BaseModel):
    lord: str
    start_date: str
    end_date: str
    duration_years: float
    is_current: bool


class DashaInfo(BaseModel):
    system: Literal["Vimshottari"] = "Vimshottari"
    moon_nakshatra_lord: str
    current_mahadasha: Optional[DashaPeriodWindow]
    current_antardasha: Optional[DashaPeriodWindow]
    mahadasha_timeline: list[MahadashaTimelineItem]


class TransitNote(BaseModel):
    planet: str
    rashi: str
    house_from_lagna: int
    house_from_moon: int
    retrograde: bool
    summary: str


class TransitsInfo(BaseModel):
    as_of_date: str
    notes: list[TransitNote]


class KundliResponse(BaseModel):
    ephe_mode: Literal["remote", "local"] = "remote"
    ephe_version: str
    chart_key: str
    calculated_at: str
    utc_datetime: str
    julian_day_ut: float
    ayanamsa: AyanamsaInfo
    native: NativeInfo
    lagna: LagnaInfo
    planets: list[PlanetPosition]
    houses: list[HouseInfo]
    dasha: DashaInfo
    transits: TransitsInfo
