"""Vimshottari Mahadasha and Antardasha calculation from natal Moon longitude."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Optional

from .ephemeris import lon_to_nakshatra, normalize_deg
from .schemas import DashaInfo, DashaPeriodWindow, MahadashaTimelineItem

MEAN_YEAR_DAYS = 365.2425
TOTAL_VIMSHOTTARI_YEARS = 120.0
NAKSHATRA_SPAN_DEG = 360.0 / 27.0

VIMSHOTTARI_SEQUENCE: list[tuple[str, float]] = [
    ("Ketu", 7.0),
    ("Venus", 20.0),
    ("Sun", 6.0),
    ("Moon", 10.0),
    ("Mars", 7.0),
    ("Rahu", 18.0),
    ("Jupiter", 16.0),
    ("Saturn", 19.0),
    ("Mercury", 17.0),
]

LORD_YEARS: dict[str, float] = dict(VIMSHOTTARI_SEQUENCE)


def _iso_date(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")


def compute_vimshottari_dasha(
    moon_lon: float,
    birth_utc: datetime,
    reference_utc: datetime,
) -> DashaInfo:
    """Compute a full 120-year Vimshottari Mahadasha/Antardasha timeline."""
    birth = birth_utc.astimezone(timezone.utc)
    ref = reference_utc.astimezone(timezone.utc)

    n_lon = normalize_deg(moon_lon)
    _nak_idx, _nak_name, _pada, nak_lord = lon_to_nakshatra(n_lon)
    pos_in_nak = n_lon % NAKSHATRA_SPAN_DEG
    elapsed_fraction = pos_in_nak / NAKSHATRA_SPAN_DEG
    balance_fraction = max(0.0, min(1.0, 1.0 - elapsed_fraction))

    start_idx = next(i for i, (lord, _yrs) in enumerate(VIMSHOTTARI_SEQUENCE) if lord == nak_lord)
    first_lord, first_years = VIMSHOTTARI_SEQUENCE[start_idx]
    _ = first_lord

    # Virtual start of the natal Mahadasha before birth keeps Antardasha proportions exact.
    elapsed_days = first_years * elapsed_fraction * MEAN_YEAR_DAYS
    cursor = birth - timedelta(days=elapsed_days)

    timeline: list[MahadashaTimelineItem] = []
    current_md: Optional[DashaPeriodWindow] = None
    current_ad: Optional[DashaPeriodWindow] = None

    for offset in range(9):
        md_idx = (start_idx + offset) % 9
        md_lord, md_years = VIMSHOTTARI_SEQUENCE[md_idx]
        md_full_start = cursor
        md_duration_days = md_years * MEAN_YEAR_DAYS
        md_end = md_full_start + timedelta(days=md_duration_days)
        md_visible_start = max(md_full_start, birth) if offset == 0 else md_full_start

        md_start_date = _iso_date(md_visible_start)
        md_end_date = _iso_date(md_end)
        md_active = md_visible_start <= ref < md_end

        if md_active:
            current_md = DashaPeriodWindow(
                lord=md_lord,
                start_date=md_start_date,
                end_date=md_end_date,
            )

        ad_cursor = md_full_start
        for ad_offset in range(9):
            ad_idx = (md_idx + ad_offset) % 9
            ad_lord, ad_base_years = VIMSHOTTARI_SEQUENCE[ad_idx]
            ad_days = (md_years * ad_base_years / TOTAL_VIMSHOTTARI_YEARS) * MEAN_YEAR_DAYS
            ad_end = ad_cursor + timedelta(days=ad_days)

            if offset == 0 and ad_end <= birth:
                ad_cursor = ad_end
                continue

            ad_visible_start = max(ad_cursor, birth) if offset == 0 else ad_cursor
            if ad_visible_start <= ref < ad_end:
                current_ad = DashaPeriodWindow(
                    lord=ad_lord,
                    start_date=_iso_date(ad_visible_start),
                    end_date=_iso_date(ad_end),
                )
            ad_cursor = ad_end

        visible_years = (md_end - md_visible_start).total_seconds() / (86400.0 * MEAN_YEAR_DAYS)
        timeline.append(
            MahadashaTimelineItem(
                lord=md_lord,
                start_date=md_start_date,
                end_date=md_end_date,
                duration_years=round(visible_years, 2),
                is_current=md_active,
            )
        )
        cursor = md_end

    # Silence unused variable warning while keeping balance explicitly calculated.
    _ = balance_fraction

    return DashaInfo(
        system="Vimshottari",
        moon_nakshatra_lord=nak_lord,
        current_mahadasha=current_md,
        current_antardasha=current_ad,
        mahadasha_timeline=timeline,
    )
