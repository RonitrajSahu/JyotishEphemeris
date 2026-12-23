/**
 * Pure TypeScript ephemeris, Vimshottari dasha, Gochar transit-factor, and
 * SHA-256 chart_key engine mirroring the Python FastAPI service contract.
 */

export type AyanamsaMode =
  | 'lahiri'
  | 'raman'
  | 'kp'
  | 'fagan_bradley'
  | 'yukteshwar';

export interface KundliRequest {
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or HH:MM:SS
  place: string;
  latitude: number;
  longitude: number;
  altitude: number;
  timezone: string; // IANA
  ayanamsa: AyanamsaMode;
  transit_at_utc?: string;
}

export interface TimeInfo {
  local_iso: string;
  utc_iso: string;
  timezone: string;
  utc_offset: string;
  utc_offset_seconds: number;
  is_dst: boolean;
  jd_ut: number;
  transit_at_utc: string;
  transit_jd_ut: number;
}

export interface AyanamsaInfo {
  mode: AyanamsaMode;
  sid_mode_id: number;
  value_deg: number;
  value_dms: string;
}

export interface PlanetPosition {
  name: string;
  body_id: number | null;
  lon: number;
  deg_in_rashi: number;
  deg_dms: string;
  rashi_index: number;
  rashi: string;
  rashi_sanskrit: string;
  nakshatra_index: number;
  nakshatra: string;
  pada: number;
  nakshatra_lord: string;
  house: number;
  speed: number;
  retrograde: boolean;
  is_derived: boolean;
}

export interface LagnaInfo {
  lon: number;
  deg_in_rashi: number;
  deg_dms: string;
  rashi_index: number;
  rashi: string;
  rashi_sanskrit: string;
  nakshatra_index: number;
  nakshatra: string;
  pada: number;
  nakshatra_lord: string;
  house_system: string;
  cusps_deg: number[];
}

export interface HouseInfo {
  house: number;
  rashi_index: number;
  rashi: string;
  rashi_sanskrit: string;
  lord: string;
  cusp_deg: number;
  planets: string[];
}

export interface AntardashaPeriod {
  lord: string;
  start_utc: string;
  end_utc: string;
  duration_days: number;
  is_active: boolean;
}

export interface MahadashaPeriod {
  lord: string;
  start_utc: string;
  end_utc: string;
  duration_years: number;
  is_active: boolean;
  antardashas: AntardashaPeriod[];
}

export interface DashaInfo {
  system: 'vimshottari';
  moon_nakshatra: string;
  moon_nakshatra_lord: string;
  balance_fraction: number;
  balance_years_at_birth: number;
  active_mahadasha: string | null;
  active_antardasha: string | null;
  timeline: MahadashaPeriod[];
}

export interface AspectHit {
  target: string;
  aspect_type: string;
  natal_lon: number;
  transit_lon: number;
  orb_deg: number;
  exactness_score: number;
}

export interface TransitPlanet {
  name: string;
  lon: number;
  deg_in_rashi: number;
  deg_dms: string;
  rashi_index: number;
  rashi: string;
  nakshatra: string;
  pada: number;
  speed: number;
  retrograde: boolean;
  house_from_lagna: number;
  house_from_moon: number;
  aspects: AspectHit[];
}

export interface TransitFactor {
  id: string;
  signal_type: 'supportive' | 'conflicting' | 'activation' | 'neutral';
  category:
    | 'lordship_match'
    | 'double_transit'
    | 'aspect_link'
    | 'retrograde_pressure'
    | 'nodal_axis'
    | 'house_occupancy';
  planet: string;
  target: string;
  score: number;
  summary: string;
  details: Record<string, string | number | boolean>;
}

export interface MetaInfo {
  service: string;
  ephe_mode: 'swieph' | 'moseph';
  ephe_path: string;
  house_system: string;
  node_mode: string;
}

export interface KundliResponse {
  chart_key: string;
  input: KundliRequest;
  meta: MetaInfo;
  time: TimeInfo;
  ayanamsa: AyanamsaInfo;
  lagna: LagnaInfo;
  houses: HouseInfo[];
  planets: PlanetPosition[];
  dasha: DashaInfo;
  transits: TransitPlanet[];
  transit_factors: TransitFactor[];
}

export interface ContractAyanamsaInfo {
  id: AyanamsaMode;
  label: string;
  value_deg: number;
}

export interface ContractNativeInfo {
  name: string;
  date: string;
  time: string;
  place: string;
  latitude: number;
  longitude: number;
  altitude: number;
  timezone: string;
}

export interface ContractLagnaInfo {
  longitude: number;
  rashi_index: number;
  rashi: string;
  nakshatra: string;
  pada: number;
  degree_in_sign: number;
}

export interface ContractPlanetPosition {
  id: string;
  name: string;
  abbr: string;
  longitude: number;
  rashi_index: number;
  rashi: string;
  degree_in_sign: number;
  nakshatra: string;
  pada: number;
  house: number;
  retrograde: boolean;
  speed_deg_per_day: number;
}

export interface ContractHouseInfo {
  house: number;
  rashi_index: number;
  rashi: string;
  cusp_longitude: number;
}

export interface ContractDashaWindow {
  lord: string;
  start_date: string;
  end_date: string;
}

export interface ContractMahadashaItem {
  lord: string;
  start_date: string;
  end_date: string;
  duration_years: number;
  is_current: boolean;
}

export interface ContractDashaInfo {
  system: 'Vimshottari';
  moon_nakshatra_lord: string;
  current_mahadasha: ContractDashaWindow | null;
  current_antardasha: ContractDashaWindow | null;
  mahadasha_timeline: ContractMahadashaItem[];
}

export interface ContractTransitNote {
  planet: string;
  rashi: string;
  house_from_lagna: number;
  house_from_moon: number;
  retrograde: boolean;
  summary: string;
}

export interface ContractTransitsInfo {
  as_of_date: string;
  notes: ContractTransitNote[];
}

export interface KundliContractResponse {
  ephe_mode: 'remote' | 'local';
  ephe_version: string;
  chart_key: string;
  calculated_at: string;
  utc_datetime: string;
  julian_day_ut: number;
  ayanamsa: ContractAyanamsaInfo;
  native: ContractNativeInfo;
  lagna: ContractLagnaInfo;
  planets: ContractPlanetPosition[];
  houses: ContractHouseInfo[];
  dasha: ContractDashaInfo;
  transits: ContractTransitsInfo;
}

export const RASHIS: ReadonlyArray<readonly [string, string, string]> = [
  ['Aries', 'Mesha', 'Mars'],
  ['Taurus', 'Vrishabha', 'Venus'],
  ['Gemini', 'Mithuna', 'Mercury'],
  ['Cancer', 'Karka', 'Moon'],
  ['Leo', 'Simha', 'Sun'],
  ['Virgo', 'Kanya', 'Mercury'],
  ['Libra', 'Tula', 'Venus'],
  ['Scorpio', 'Vrishchika', 'Mars'],
  ['Sagittarius', 'Dhanu', 'Jupiter'],
  ['Capricorn', 'Makara', 'Saturn'],
  ['Aquarius', 'Kumbha', 'Saturn'],
  ['Pisces', 'Meena', 'Jupiter'],
];

export const NAKSHATRAS: readonly string[] = [
  'Ashwini',
  'Bharani',
  'Krittika',
  'Rohini',
  'Mrigashira',
  'Ardra',
  'Punarvasu',
  'Pushya',
  'Ashlesha',
  'Magha',
  'Purva Phalguni',
  'Uttara Phalguni',
  'Hasta',
  'Chitra',
  'Swati',
  'Vishakha',
  'Anuradha',
  'Jyeshtha',
  'Mula',
  'Purva Ashadha',
  'Uttara Ashadha',
  'Shravana',
  'Dhanishta',
  'Shatabhisha',
  'Purva Bhadrapada',
  'Uttara Bhadrapada',
  'Revati',
];

export const VIMSHOTTARI_SEQUENCE: ReadonlyArray<readonly [string, number]> = [
  ['Ketu', 7],
  ['Venus', 20],
  ['Sun', 6],
  ['Moon', 10],
  ['Mars', 7],
  ['Rahu', 18],
  ['Jupiter', 16],
  ['Saturn', 19],
  ['Mercury', 17],
];

const SID_MODE_IDS: Record<AyanamsaMode, number> = {
  fagan_bradley: 0,
  lahiri: 1,
  raman: 3,
  kp: 5,
  yukteshwar: 7,
};

const BODY_IDS: Record<string, number | null> = {
  Sun: 0,
  Moon: 1,
  Mercury: 2,
  Venus: 3,
  Mars: 4,
  Jupiter: 5,
  Saturn: 6,
  Rahu: 11, // swe.TRUE_NODE
  Ketu: null,
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const MEAN_YEAR_DAYS = 365.2425;
const MAX_ASPECT_ORB = 8.0;

const SPECIAL_ASPECTS: Record<string, ReadonlyArray<readonly [string, number]>> = {
  Mars: [
    ['4th_drishti', 90],
    ['8th_drishti', 210],
  ],
  Jupiter: [
    ['5th_drishti', 120],
    ['9th_drishti', 240],
  ],
  Saturn: [
    ['3rd_drishti', 60],
    ['10th_drishti', 270],
  ],
  Rahu: [
    ['5th_drishti', 120],
    ['9th_drishti', 240],
  ],
  Ketu: [
    ['5th_drishti', 120],
    ['9th_drishti', 240],
  ],
};

const SIGN_ASPECT_OFFSETS: Record<string, number[]> = {
  Sun: [1, 7],
  Moon: [1, 7],
  Mercury: [1, 7],
  Venus: [1, 7],
  Mars: [1, 4, 7, 8],
  Jupiter: [1, 5, 7, 9],
  Saturn: [1, 3, 7, 10],
  Rahu: [1, 5, 7, 9],
  Ketu: [1, 5, 7, 9],
};

const BENEFICS = new Set(['Jupiter', 'Venus']);
const MALEFICS = new Set(['Saturn', 'Mars', 'Rahu', 'Ketu']);
const KENDRA_TRIKONA = new Set([1, 4, 5, 7, 9, 10]);
const DUSTHANA = new Set([6, 8, 12]);

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatDms(deg: number): string {
  const total = normalizeDeg(deg);
  let d = Math.floor(total);
  const mFloat = (total - d) * 60;
  let m = Math.floor(mFloat);
  let s = (mFloat - m) * 60;
  if (Number(s.toFixed(2)) >= 60) {
    s = 0;
    m += 1;
  }
  if (m >= 60) {
    m = 0;
    d = (d + 1) % 360;
  }
  const dd = String(d).padStart(3, '0');
  const mm = String(m).padStart(2, '0');
  const ss = s.toFixed(2).padStart(5, '0');
  return `${dd}°${mm}'${ss}"`;
}

export function lonToRashi(lon: number) {
  const n = normalizeDeg(lon);
  const idx = Math.floor(n / 30) % 12;
  const [name, sanskrit, lord] = RASHIS[idx];
  return {
    rashi_index: idx,
    rashi: name,
    rashi_sanskrit: sanskrit,
    lord,
    deg_in_rashi: n - idx * 30,
  };
}

export function lonToNakshatra(lon: number) {
  const n = normalizeDeg(lon);
  const span = 360 / 27;
  const idx = Math.floor(n / span) % 27;
  const pos = n - idx * span;
  const pada = Math.min(4, Math.max(1, Math.floor(pos / (span / 4)) + 1));
  const [lord] = VIMSHOTTARI_SEQUENCE[idx % 9];
  return {
    nakshatra_index: idx,
    nakshatra: NAKSHATRAS[idx],
    pada,
    nakshatra_lord: lord,
  };
}

export function wholeSignHouse(planetRashiIdx: number, referenceRashiIdx: number): number {
  return ((planetRashiIdx - referenceRashiIdx + 12) % 12) + 1;
}

export function formatUtcOffset(offsetSeconds: number): string {
  const sign = offsetSeconds >= 0 ? '+' : '-';
  const abs = Math.abs(offsetSeconds);
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function validateKundliRequest(req: KundliRequest): string[] {
  const errors: string[] = [];
  if (!req.name.trim()) {
    errors.push('Name is required.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.date)) {
    errors.push('Date must be formatted as YYYY-MM-DD.');
  } else {
    const [y, m, d] = req.date.split('-').map(Number);
    const probe = new Date(Date.UTC(y, m - 1, d));
    if (
      probe.getUTCFullYear() !== y ||
      probe.getUTCMonth() !== m - 1 ||
      probe.getUTCDate() !== d
    ) {
      errors.push('Date is not a valid calendar date.');
    }
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(req.time)) {
    errors.push('Time must be formatted as HH:MM or HH:MM:SS.');
  } else {
    const parts = req.time.split(':').map(Number);
    const [hh, mm, ss = 0] = parts;
    if (hh > 23 || mm > 59 || ss > 59) {
      errors.push('Time must be a valid 24-hour clock value.');
    }
  }
  if (!req.place.trim()) {
    errors.push('Place is required.');
  }
  if (!Number.isFinite(req.latitude) || req.latitude < -90 || req.latitude > 90) {
    errors.push('Latitude must be between -90 and 90.');
  }
  if (!Number.isFinite(req.longitude) || req.longitude < -180 || req.longitude > 180) {
    errors.push('Longitude must be between -180 and 180.');
  }
  if (!Number.isFinite(req.altitude) || req.altitude < -500 || req.altitude > 10000) {
    errors.push('Altitude must be between -500 and 10,000 meters.');
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: req.timezone });
  } catch {
    errors.push(`Unknown IANA timezone: ${req.timezone}`);
  }
  if (req.transit_at_utc && req.transit_at_utc.trim() !== '') {
    const parsed = Date.parse(req.transit_at_utc);
    if (Number.isNaN(parsed)) {
      errors.push('transit_at_utc must be a valid ISO-8601 timestamp.');
    }
  }
  return errors;
}

function getZoneParts(utcMs: number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map: Record<string, number> = {};
  for (const part of fmt.formatToParts(new Date(utcMs))) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

function getZoneOffsetSeconds(utcMs: number, timeZone: string): number {
  const p = getZoneParts(utcMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - utcMs) / 1000);
}

/**
 * Converts local wall-clock date/time + IANA timezone into exact UTC instant
 * using Intl.DateTimeFormat (handles historical IST wartime +06:30 and DST).
 */
export function localToUtc(dateStr: string, timeStr: string, timeZone: string) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const tParts = timeStr.split(':').map(Number);
  const [hh, mm, ss = 0] = tParts;
  const wallAsUtc = Date.UTC(y, mo - 1, d, hh, mm, ss);

  // Two-pass fixed-point iteration resolves DST boundaries accurately.
  let offsetSec = getZoneOffsetSeconds(wallAsUtc, timeZone);
  let utcMs = wallAsUtc - offsetSec * 1000;
  const refinedOffset = getZoneOffsetSeconds(utcMs, timeZone);
  if (refinedOffset !== offsetSec) {
    offsetSec = refinedOffset;
    utcMs = wallAsUtc - offsetSec * 1000;
  }

  const janOffset = getZoneOffsetSeconds(Date.UTC(y, 0, 15, 12, 0, 0), timeZone);
  const julOffset = getZoneOffsetSeconds(Date.UTC(y, 6, 15, 12, 0, 0), timeZone);
  const stdOffset = Math.min(janOffset, julOffset);
  const isDst = offsetSec > stdOffset;

  const hhStr = String(hh).padStart(2, '0');
  const mmStr = String(mm).padStart(2, '0');
  const ssStr = String(ss).padStart(2, '0');
  const offsetStr = formatUtcOffset(offsetSec);

  return {
    utcMs,
    utcIso: new Date(utcMs).toISOString().replace('.000Z', 'Z'),
    localIso: `${dateStr}T${hhStr}:${mmStr}:${ssStr}${offsetStr}`,
    offsetSeconds: offsetSec,
    offsetStr,
    isDst,
  };
}

export function dateToJdUt(utcMs: number): number {
  return utcMs / 86400000 + 2440587.5;
}

/**
 * Sidereal ayanamsa offset (degrees) relative to mean tropical equinox of date.
 * Calibrated at J2000.0 (JD 2451545.0) with general precession 50.290966"/yr.
 */
export function computeAyanamsaDeg(jdUt: number, mode: AyanamsaMode): number {
  const t = (jdUt - 2451545.0) / 36525.0;
  const precession = 1.396971278 * t + 0.0003086 * t * t;
  const baseLahiri = 23.853056 + precession; // Lahiri J2000 ~ 23°51'11"
  switch (mode) {
    case 'lahiri':
      return baseLahiri;
    case 'kp':
      return 23.758611 + precession; // ~5.67' less than Lahiri
    case 'raman':
      return 22.411389 + precession; // ~1°26.5' less than Lahiri
    case 'fagan_bradley':
      return 24.736389 + precession; // ~53' greater than Lahiri
    case 'yukteshwar':
      return 22.463889 + precession; // ~1°23.3' less than Lahiri
  }
}

// --- Meeus-inspired Keplerian solar system elements (tropical J2000) ---

function solveKepler(M: number, e: number): number {
  let E = M;
  for (let i = 0; i < 6; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-9) break;
  }
  return E;
}

interface HeliocElems {
  a: number;
  e: number;
  i: number;
  L0: number;
  n: number; // deg/day
  wBar: number;
  node: number;
}

const PLANET_ELEMS: Record<string, HeliocElems> = {
  Earth: { a: 1.00000102, e: 0.01670863, i: 0.0, L0: 100.46646, n: 0.98564736, wBar: 102.93735, node: 0.0 },
  Mercury: { a: 0.38709893, e: 0.20563069, i: 7.00487, L0: 252.25084, n: 4.09233445, wBar: 77.45645, node: 48.33167 },
  Venus: { a: 0.72333199, e: 0.00677323, i: 3.39471, L0: 181.97973, n: 1.60213034, wBar: 131.53298, node: 76.68069 },
  Mars: { a: 1.52366231, e: 0.09341233, i: 1.85061, L0: 355.45332, n: 0.52403295, wBar: 336.04084, node: 49.57854 },
  Jupiter: { a: 5.20336301, e: 0.04839266, i: 1.3053, L0: 34.40438, n: 0.08309121, wBar: 14.75385, node: 100.55615 },
  Saturn: { a: 9.53707032, e: 0.0541506, i: 2.48446, L0: 49.94432, n: 0.03345965, wBar: 92.43194, node: 113.71504 },
};

function heliocentricXYZ(el: HeliocElems, d: number): [number, number, number] {
  const L = normalizeDeg(el.L0 + el.n * d);
  const M = normalizeDeg(L - el.wBar) * DEG2RAD;
  const E = solveKepler(M, el.e);
  const xv = el.a * (Math.cos(E) - el.e);
  const yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);

  const O = el.node * DEG2RAD;
  const w = (el.wBar - el.node) * DEG2RAD;
  const inc = el.i * DEG2RAD;
  const vw = v + w;

  const x = r * (Math.cos(O) * Math.cos(vw) - Math.sin(O) * Math.sin(vw) * Math.cos(inc));
  const y = r * (Math.sin(O) * Math.cos(vw) + Math.cos(O) * Math.sin(vw) * Math.cos(inc));
  const z = r * (Math.sin(vw) * Math.sin(inc));
  return [x, y, z];
}

function tropicalGeocentricLon(planet: string, jdUt: number): number {
  const d = jdUt - 2451545.0;
  const T = d / 36525.0;

  if (planet === 'Moon') {
    const Lp = normalizeDeg(218.3164477 + 481267.88123421 * T);
    const D = normalizeDeg(297.8501921 + 445267.1114034 * T) * DEG2RAD;
    const M = normalizeDeg(357.5291092 + 35999.0502909 * T) * DEG2RAD;
    const Mp = normalizeDeg(134.9633964 + 477198.8675055 * T) * DEG2RAD;
    const F = normalizeDeg(93.272095 + 483202.0175233 * T) * DEG2RAD;
    const corr =
      6.288774 * Math.sin(Mp) +
      1.274027 * Math.sin(2 * D - Mp) +
      0.658314 * Math.sin(2 * D) +
      0.213618 * Math.sin(2 * Mp) -
      0.185116 * Math.sin(M) -
      0.114332 * Math.sin(2 * F) +
      0.058793 * Math.sin(2 * D - 2 * Mp) +
      0.057066 * Math.sin(2 * D - M - Mp) +
      0.053322 * Math.sin(2 * D + Mp) +
      0.045758 * Math.sin(2 * D - M);
    return normalizeDeg(Lp + corr);
  }

  if (planet === 'Rahu') {
    // True ascending node approximation (mean node + main lunar/solar osculating term).
    const omega = normalizeDeg(125.04452 - 1934.136261 * T + 0.0020708 * T * T);
    const D = normalizeDeg(297.8501921 + 445267.1114034 * T) * DEG2RAD;
    const F = normalizeDeg(93.272095 + 483202.0175233 * T) * DEG2RAD;
    const osc = -1.4979 * Math.sin(2 * (D - F)) - 0.15 * Math.sin(D);
    return normalizeDeg(omega + osc);
  }

  const [ex, ey] = heliocentricXYZ(PLANET_ELEMS.Earth, d);
  if (planet === 'Sun') {
    return normalizeDeg(Math.atan2(-ey, -ex) * RAD2DEG);
  }

  const [px, py] = heliocentricXYZ(PLANET_ELEMS[planet], d);
  let lon = normalizeDeg(Math.atan2(py - ey, px - ex) * RAD2DEG);

  // Primary Jupiter-Saturn great inequality correction for realistic multi-decade accuracy.
  if (planet === 'Jupiter') {
    const Mj = normalizeDeg(34.404 + 0.08309121 * d - 14.754) * DEG2RAD;
    const Ms = normalizeDeg(49.944 + 0.03345965 * d - 92.432) * DEG2RAD;
    lon += -0.332 * Math.sin(2 * Mj - 5 * Ms - 67.6 * DEG2RAD);
  } else if (planet === 'Saturn') {
    const Mj = normalizeDeg(34.404 + 0.08309121 * d - 14.754) * DEG2RAD;
    const Ms = normalizeDeg(49.944 + 0.03345965 * d - 92.432) * DEG2RAD;
    lon += 0.812 * Math.sin(2 * Mj - 5 * Ms - 67.6 * DEG2RAD);
  }
  return normalizeDeg(lon);
}

function siderealPlanetSample(planet: string, jdUt: number, ayanamsaMode: AyanamsaMode) {
  const ayan = computeAyanamsaDeg(jdUt, ayanamsaMode);
  const dt = 0.05; // days for central difference velocity
  const lon = normalizeDeg(tropicalGeocentricLon(planet, jdUt) - ayan);
  const lonPrev = normalizeDeg(tropicalGeocentricLon(planet, jdUt - dt) - computeAyanamsaDeg(jdUt - dt, ayanamsaMode));
  const lonNext = normalizeDeg(tropicalGeocentricLon(planet, jdUt + dt) - computeAyanamsaDeg(jdUt + dt, ayanamsaMode));
  let diff = lonNext - lonPrev;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  const speed = diff / (2 * dt);
  return { lon, speed, retrograde: speed < 0 };
}

function computeSiderealLagna(jdUt: number, latDeg: number, lonDeg: number, ayanamsaMode: AyanamsaMode): number {
  const T = (jdUt - 2451545.0) / 36525.0;
  const gmst = normalizeDeg(
    280.46061837 + 360.98564736629 * (jdUt - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000
  );
  const lstRad = normalizeDeg(gmst + lonDeg) * DEG2RAD;
  const epsRad = (23.439291 - 0.0130042 * T) * DEG2RAD;
  const latRad = latDeg * DEG2RAD;

  // Meeus ascendant formula
  const y = -Math.cos(lstRad);
  const x = Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad);
  const tropAsc = normalizeDeg(Math.atan2(y, x) * RAD2DEG + 180);
  const ayan = computeAyanamsaDeg(jdUt, ayanamsaMode);
  return normalizeDeg(tropAsc - ayan);
}

// --- Pure JS SHA-256 (sync, deterministic, works in browser & Node tests) ---

const SHA_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rrot(v: number, bits: number): number {
  return (v >>> bits) | (v << (32 - bits));
}

export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 9 + 63) & ~63);
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let i = 0; i < padLen; i += 64) {
    for (let j = 0; j < 16; j++) {
      w[j] = view.getUint32(i + j * 4, false);
    }
    for (let j = 16; j < 64; j++) {
      const s0 = rrot(w[j - 15], 7) ^ rrot(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      const s1 = rrot(w[j - 2], 17) ^ rrot(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let j = 0; j < 64; j++) {
      const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA_K[j] + w[j]) >>> 0;
      const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

export function computeChartKey(
  jdUt: number,
  latitude: number,
  longitude: number,
  altitude: number,
  ayanamsa: AyanamsaMode,
  houseSystem = 'whole_sign',
  epheMode: 'swieph' | 'moseph' = 'moseph'
): string {
  // Sorted keys matching Python json.dumps(..., sort_keys=True, separators=(",", ":"))
  const canonical = JSON.stringify({
    altitude: roundTo(altitude, 2),
    ayanamsa,
    ephe_mode: epheMode,
    house_system: houseSystem,
    jd_ut: roundTo(jdUt, 8),
    lat: roundTo(latitude, 6),
    lon: roundTo(longitude, 6),
  });
  return sha256Hex(canonical);
}

// --- Vimshottari Mahadasha & Antardasha ---

export function computeVimshottariDasha(
  moonLon: number,
  birthUtcMs: number,
  refUtcMs: number
): DashaInfo {
  const nLon = normalizeDeg(moonLon);
  const nak = lonToNakshatra(nLon);
  const span = 360 / 27;
  const posInNak = nLon % span;
  const elapsedFrac = posInNak / span;
  const balanceFrac = Math.max(0, Math.min(1, 1 - elapsedFrac));

  const startIdx = VIMSHOTTARI_SEQUENCE.findIndex(([l]) => l === nak.nakshatra_lord);
  const firstYears = VIMSHOTTARI_SEQUENCE[startIdx][1];
  const balanceYears = firstYears * balanceFrac;

  let cursorMs = birthUtcMs - firstYears * elapsedFrac * MEAN_YEAR_DAYS * 86400000;
  const timeline: MahadashaPeriod[] = [];
  let activeMd: string | null = null;
  let activeAd: string | null = null;

  for (let offset = 0; offset < 9; offset++) {
    const mdIdx = (startIdx + offset) % 9;
    const [mdLord, mdYears] = VIMSHOTTARI_SEQUENCE[mdIdx];
    const mdFullStart = cursorMs;
    const mdEnd = mdFullStart + mdYears * MEAN_YEAR_DAYS * 86400000;
    const mdVisibleStart = offset === 0 ? Math.max(mdFullStart, birthUtcMs) : mdFullStart;

    const antardashas: AntardashaPeriod[] = [];
    let adCursor = mdFullStart;
    for (let adOffset = 0; adOffset < 9; adOffset++) {
      const adIdx = (mdIdx + adOffset) % 9;
      const [adLord, adBaseYears] = VIMSHOTTARI_SEQUENCE[adIdx];
      const adEnd = adCursor + ((mdYears * adBaseYears) / 120) * MEAN_YEAR_DAYS * 86400000;
      if (offset === 0 && adEnd <= birthUtcMs) {
        adCursor = adEnd;
        continue;
      }
      const adVisibleStart = offset === 0 ? Math.max(adCursor, birthUtcMs) : adCursor;
      const isAdActive = adVisibleStart <= refUtcMs && refUtcMs < adEnd;
      if (isAdActive) {
        activeMd = mdLord;
        activeAd = adLord;
      }
      antardashas.push({
        lord: adLord,
        start_utc: new Date(adVisibleStart).toISOString().replace('.000Z', 'Z'),
        end_utc: new Date(adEnd).toISOString().replace('.000Z', 'Z'),
        duration_days: roundTo((adEnd - adVisibleStart) / 86400000, 2),
        is_active: isAdActive,
      });
      adCursor = adEnd;
    }

    const isMdActive = mdVisibleStart <= refUtcMs && refUtcMs < mdEnd;
    if (isMdActive && !activeMd) {
      activeMd = mdLord;
    }
    timeline.push({
      lord: mdLord,
      start_utc: new Date(mdVisibleStart).toISOString().replace('.000Z', 'Z'),
      end_utc: new Date(mdEnd).toISOString().replace('.000Z', 'Z'),
      duration_years: roundTo((mdEnd - mdVisibleStart) / (86400000 * MEAN_YEAR_DAYS), 4),
      is_active: isMdActive,
      antardashas,
    });
    cursorMs = mdEnd;
  }

  return {
    system: 'vimshottari',
    moon_nakshatra: nak.nakshatra,
    moon_nakshatra_lord: nak.nakshatra_lord,
    balance_fraction: roundTo(balanceFrac, 6),
    balance_years_at_birth: roundTo(balanceYears, 4),
    active_mahadasha: activeMd,
    active_antardasha: activeAd,
    timeline,
  };
}

// --- Gochar transits & Transit-over-Dasha scoring ---

function directedSep(fromLon: number, toLon: number): number {
  return normalizeDeg(toLon - fromLon);
}

function findAspects(transitName: string, transitLon: number, targets: ReadonlyArray<readonly [string, number]>): AspectHit[] {
  const candidates: Array<[string, number]> = [
    ['conjunction', 0],
    ['7th_drishti', 180],
  ];
  for (const [label, angle] of SPECIAL_ASPECTS[transitName] ?? []) {
    candidates.push([label, angle]);
  }
  const hits: AspectHit[] = [];
  for (const [targetName, natalLon] of targets) {
    const sep = directedSep(transitLon, natalLon);
    for (const [label, ideal] of candidates) {
      const d = Math.abs(sep - ideal);
      const orb = Math.min(d, 360 - d);
      if (orb <= MAX_ASPECT_ORB) {
        hits.push({
          target: targetName,
          aspect_type: label,
          natal_lon: roundTo(natalLon, 6),
          transit_lon: roundTo(transitLon, 6),
          orb_deg: roundTo(orb, 3),
          exactness_score: roundTo(Math.max(0, 1 - orb / MAX_ASPECT_ORB), 3),
        });
      }
    }
  }
  return hits.sort((a, b) => a.orb_deg - b.orb_deg || a.target.localeCompare(b.target));
}

function aspectedHouses(t: TransitPlanet): Set<number> {
  const offsets = SIGN_ASPECT_OFFSETS[t.name] ?? [1, 7];
  return new Set(offsets.map((off) => ((t.house_from_lagna - 1 + off - 1) % 12) + 1));
}

export function scoreTransitFactors(
  transits: TransitPlanet[],
  lagna: LagnaInfo,
  houses: HouseInfo[],
  planets: PlanetPosition[],
  dasha: DashaInfo
): TransitFactor[] {
  const factors: TransitFactor[] = [];
  const tMap = new Map(transits.map((t) => [t.name, t]));
  const nMap = new Map(planets.map((p) => [p.name, p]));
  const ownedHouses = new Map<string, number[]>();
  for (const h of houses) {
    const list = ownedHouses.get(h.lord) ?? [];
    list.push(h.house);
    ownedHouses.set(h.lord, list);
  }

  const activeLords: Array<[string, string, number]> = [];
  if (dasha.active_mahadasha) {
    activeLords.push(['Mahadasha', dasha.active_mahadasha, 1.0]);
  }
  if (dasha.active_antardasha && dasha.active_antardasha !== dasha.active_mahadasha) {
    activeLords.push(['Antardasha', dasha.active_antardasha, 0.78]);
  }

  for (const [role, lord, weight] of activeLords) {
    const tSelf = tMap.get(lord);
    if (tSelf) {
      if (KENDRA_TRIKONA.has(tSelf.house_from_lagna)) {
        factors.push({
          id: `lord_house_${role.toLowerCase()}_${lord.toLowerCase()}`,
          signal_type: 'supportive',
          category: 'house_occupancy',
          planet: lord,
          target: `${role} Lord (${lord})`,
          score: roundTo(0.42 * weight, 3),
          summary: `Transiting ${lord} occupies supportive House ${tSelf.house_from_lagna} (${tSelf.rashi}) from Lagna.`,
          details: { role, house_from_lagna: tSelf.house_from_lagna, house_from_moon: tSelf.house_from_moon, rashi: tSelf.rashi },
        });
      } else if (DUSTHANA.has(tSelf.house_from_lagna)) {
        factors.push({
          id: `lord_dusthana_${role.toLowerCase()}_${lord.toLowerCase()}`,
          signal_type: 'conflicting',
          category: 'house_occupancy',
          planet: lord,
          target: `${role} Lord (${lord})`,
          score: roundTo(-0.36 * weight, 3),
          summary: `Transiting ${lord} moves through Dusthana House ${tSelf.house_from_lagna} (${tSelf.rashi}), creating friction.`,
          details: { role, house_from_lagna: tSelf.house_from_lagna, house_from_moon: tSelf.house_from_moon, rashi: tSelf.rashi },
        });
      }
      if (tSelf.retrograde && lord !== 'Rahu' && lord !== 'Ketu') {
        factors.push({
          id: `retro_${role.toLowerCase()}_${lord.toLowerCase()}`,
          signal_type: 'conflicting',
          category: 'retrograde_pressure',
          planet: lord,
          target: `${role} Lord (${lord})`,
          score: roundTo(-0.22 * weight, 3),
          summary: `${role} lord ${lord} is retrograde in Gochar (${tSelf.rashi}), indicating delays or review.`,
          details: { speed: tSelf.speed, rashi: tSelf.rashi },
        });
      }
    }

    for (const hNum of ownedHouses.get(lord) ?? []) {
      for (const trigger of ['Jupiter', 'Saturn', 'Mars', 'Rahu', 'Ketu']) {
        const tp = tMap.get(trigger);
        if (!tp || tp.house_from_lagna !== hNum) continue;
        const isBenefic = BENEFICS.has(trigger);
        const sign = isBenefic ? 1 : -0.8;
        const base = trigger === 'Jupiter' || trigger === 'Saturn' ? 0.34 : 0.24;
        factors.push({
          id: `lordship_${lord.toLowerCase()}_${trigger.toLowerCase()}_h${hNum}`,
          signal_type: isBenefic ? 'supportive' : 'activation',
          category: 'lordship_match',
          planet: trigger,
          target: `House ${hNum} (ruled by ${role} ${lord})`,
          score: roundTo(sign * base * weight, 3),
          summary: `Transiting ${trigger} occupies House ${hNum} (${tp.rashi}), ruled by active ${role} lord ${lord}.`,
          details: { owned_house: hNum, dasha_role: role, dasha_lord: lord, retrograde: tp.retrograde },
        });
      }
    }

    for (const tp of transits) {
      for (const hit of tp.aspects) {
        if (hit.target !== lord) continue;
        let sigType: TransitFactor['signal_type'] = 'activation';
        let delta = (0.2 + 0.2 * hit.exactness_score) * weight;
        if (BENEFICS.has(tp.name)) {
          sigType = 'supportive';
          delta = (0.35 + 0.35 * hit.exactness_score) * weight;
        } else if (MALEFICS.has(tp.name)) {
          sigType = 'conflicting';
          delta = -(0.3 + 0.32 * hit.exactness_score) * weight;
        }
        factors.push({
          id: `aspect_${tp.name.toLowerCase()}_${hit.aspect_type}_${lord.toLowerCase()}`,
          signal_type: sigType,
          category: tp.name === 'Rahu' || tp.name === 'Ketu' ? 'nodal_axis' : 'aspect_link',
          planet: tp.name,
          target: `Natal ${lord} (${role})`,
          score: roundTo(Math.max(-1, Math.min(1, delta)), 3),
          summary: `Transiting ${tp.name} forms ${hit.aspect_type.replace('_', ' ')} to natal ${role} lord ${lord} (orb ${hit.orb_deg.toFixed(2)}°).`,
          details: { aspect_type: hit.aspect_type, orb_deg: hit.orb_deg, exactness_score: hit.exactness_score, transit_retrograde: tp.retrograde },
        });
      }
    }
  }

  const jup = tMap.get('Jupiter');
  const sat = tMap.get('Saturn');
  if (jup && sat) {
    const jSet = aspectedHouses(jup);
    const sSet = aspectedHouses(sat);
    const activeLordHouses = new Set(activeLords.map(([, l]) => nMap.get(l)?.house).filter((x): x is number => x !== undefined));
    const moonHouse = nMap.get('Moon')?.house;

    for (let hNum = 1; hNum <= 12; hNum++) {
      if (!jSet.has(hNum) || !sSet.has(hNum)) continue;
      const hitsLord = activeLordHouses.has(hNum);
      const hitsAxis = hNum === 1 || hNum === 7 || hNum === 10 || hNum === moonHouse;
      if (!hitsLord && !hitsAxis) continue;
      const rName = RASHIS[(lagna.rashi_index + hNum - 1) % 12][0];
      factors.push({
        id: `double_transit_h${hNum}`,
        signal_type: 'activation',
        category: 'double_transit',
        planet: 'Jupiter+Saturn',
        target: `House ${hNum} (${rName})`,
        score: roundTo(hitsLord ? 0.68 : 0.44, 3),
        summary: `Double transit: Jupiter (H${jup.house_from_lagna}) and Saturn (H${sat.house_from_lagna}) both influence House ${hNum} (${rName}), which ${hitsLord ? 'contains an active dasha lord' : 'activates a cardinal/Moon axis'}.`,
        details: { house_from_lagna: hNum, rashi: rName, jupiter_house: jup.house_from_lagna, saturn_house: sat.house_from_lagna, contains_active_lord: hitsLord },
      });
    }
  }

  for (const node of ['Rahu', 'Ketu']) {
    const tNode = tMap.get(node);
    if (!tNode) continue;
    for (const hit of tNode.aspects) {
      if ((hit.target === 'Lagna' || hit.target === 'Moon') && (hit.aspect_type === 'conjunction' || hit.aspect_type === '7th_drishti')) {
        factors.push({
          id: `nodal_${node.toLowerCase()}_${hit.target.toLowerCase()}`,
          signal_type: hit.orb_deg < 4 ? 'conflicting' : 'activation',
          category: 'nodal_axis',
          planet: node,
          target: `Natal ${hit.target}`,
          score: roundTo(hit.orb_deg < 4 ? -0.34 : -0.18, 3),
          summary: `Nodal trigger: ${node} makes ${hit.aspect_type.replace('_', ' ')} with natal ${hit.target} (orb ${hit.orb_deg.toFixed(2)}°).`,
          details: { orb_deg: hit.orb_deg, exactness_score: hit.exactness_score },
        });
      }
    }
  }

  const dedup = new Map<string, TransitFactor>();
  for (const f of factors) {
    const prev = dedup.get(f.id);
    if (!prev || Math.abs(f.score) > Math.abs(prev.score)) {
      dedup.set(f.id, f);
    }
  }
  return [...dedup.values()].sort((a, b) => Math.abs(b.score) - Math.abs(a.score) || a.id.localeCompare(b.id));
}

export function computeKundliPreview(req: KundliRequest): KundliResponse {
  const local = localToUtc(req.date, req.time, req.timezone);
  const transitUtcMs =
    req.transit_at_utc && req.transit_at_utc.trim() !== ''
      ? Date.parse(req.transit_at_utc)
      : Date.now();
  const transitIso = new Date(transitUtcMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const jdUt = dateToJdUt(local.utcMs);
  const transitJdUt = dateToJdUt(transitUtcMs);
  const ayanVal = computeAyanamsaDeg(jdUt, req.ayanamsa);

  const lagnaLon = computeSiderealLagna(jdUt, req.latitude, req.longitude, req.ayanamsa);
  const lagnaR = lonToRashi(lagnaLon);
  const lagnaN = lonToNakshatra(lagnaLon);
  const cuspsDeg = Array.from({ length: 12 }, (_, i) => roundTo(((lagnaR.rashi_index + i) % 12) * 30, 6));

  const lagna: LagnaInfo = {
    lon: roundTo(lagnaLon, 6),
    deg_in_rashi: roundTo(lagnaR.deg_in_rashi, 6),
    deg_dms: formatDms(lagnaR.deg_in_rashi),
    rashi_index: lagnaR.rashi_index,
    rashi: lagnaR.rashi,
    rashi_sanskrit: lagnaR.rashi_sanskrit,
    nakshatra_index: lagnaN.nakshatra_index,
    nakshatra: lagnaN.nakshatra,
    pada: lagnaN.pada,
    nakshatra_lord: lagnaN.nakshatra_lord,
    house_system: 'whole_sign',
    cusps_deg: cuspsDeg,
  };

  const primaryBodies = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu'];
  const planets: PlanetPosition[] = [];
  let rahuSample: PlanetPosition | null = null;

  for (const name of primaryBodies) {
    const sample = siderealPlanetSample(name, jdUt, req.ayanamsa);
    const r = lonToRashi(sample.lon);
    const n = lonToNakshatra(sample.lon);
    const pos: PlanetPosition = {
      name,
      body_id: BODY_IDS[name],
      lon: roundTo(sample.lon, 6),
      deg_in_rashi: roundTo(r.deg_in_rashi, 6),
      deg_dms: formatDms(r.deg_in_rashi),
      rashi_index: r.rashi_index,
      rashi: r.rashi,
      rashi_sanskrit: r.rashi_sanskrit,
      nakshatra_index: n.nakshatra_index,
      nakshatra: n.nakshatra,
      pada: n.pada,
      nakshatra_lord: n.nakshatra_lord,
      house: wholeSignHouse(r.rashi_index, lagna.rashi_index),
      speed: roundTo(sample.speed, 6),
      retrograde: sample.retrograde,
      is_derived: false,
    };
    planets.push(pos);
    if (name === 'Rahu') rahuSample = pos;
  }

  if (rahuSample) {
    const ketuLon = normalizeDeg(rahuSample.lon + 180);
    const r = lonToRashi(ketuLon);
    const n = lonToNakshatra(ketuLon);
    planets.push({
      name: 'Ketu',
      body_id: null,
      lon: roundTo(ketuLon, 6),
      deg_in_rashi: roundTo(r.deg_in_rashi, 6),
      deg_dms: formatDms(r.deg_in_rashi),
      rashi_index: r.rashi_index,
      rashi: r.rashi,
      rashi_sanskrit: r.rashi_sanskrit,
      nakshatra_index: n.nakshatra_index,
      nakshatra: n.nakshatra,
      pada: n.pada,
      nakshatra_lord: n.nakshatra_lord,
      house: wholeSignHouse(r.rashi_index, lagna.rashi_index),
      speed: rahuSample.speed,
      retrograde: rahuSample.retrograde,
      is_derived: true,
    });
  }

  const houses: HouseInfo[] = Array.from({ length: 12 }, (_, idx) => {
    const house = idx + 1;
    const rIdx = (lagna.rashi_index + idx) % 12;
    const [rName, rSanskrit, lord] = RASHIS[rIdx];
    return {
      house,
      rashi_index: rIdx,
      rashi: rName,
      rashi_sanskrit: rSanskrit,
      lord,
      cusp_deg: rIdx * 30,
      planets: planets.filter((p) => p.house === house).map((p) => p.name),
    };
  });

  const moonPos = planets.find((p) => p.name === 'Moon')!;
  const dasha = computeVimshottariDasha(moonPos.lon, local.utcMs, transitUtcMs);

  const targets: Array<[string, number]> = [['Lagna', lagna.lon], ...planets.map((p): [string, number] => [p.name, p.lon])];
  const transitRaw = primaryBodies.map((name) => ({ name, ...siderealPlanetSample(name, transitJdUt, req.ayanamsa) }));
  const rahuT = transitRaw.find((x) => x.name === 'Rahu')!;
  transitRaw.push({
    name: 'Ketu',
    lon: normalizeDeg(rahuT.lon + 180),
    speed: rahuT.speed,
    retrograde: rahuT.retrograde,
  });

  const transits: TransitPlanet[] = transitRaw.map((t) => {
    const r = lonToRashi(t.lon);
    const n = lonToNakshatra(t.lon);
    return {
      name: t.name,
      lon: roundTo(t.lon, 6),
      deg_in_rashi: roundTo(r.deg_in_rashi, 6),
      deg_dms: formatDms(r.deg_in_rashi),
      rashi_index: r.rashi_index,
      rashi: r.rashi,
      nakshatra: n.nakshatra,
      pada: n.pada,
      speed: roundTo(t.speed, 6),
      retrograde: t.retrograde,
      house_from_lagna: wholeSignHouse(r.rashi_index, lagna.rashi_index),
      house_from_moon: wholeSignHouse(r.rashi_index, moonPos.rashi_index),
      aspects: findAspects(t.name, t.lon, targets),
    };
  });

  const transit_factors = scoreTransitFactors(transits, lagna, houses, planets, dasha);
  const chart_key = computeChartKey(jdUt, req.latitude, req.longitude, req.altitude, req.ayanamsa, 'whole_sign', 'moseph');

  return {
    chart_key,
    input: { ...req },
    meta: {
      service: 'JyotishEphemeris (In-Browser Preview)',
      ephe_mode: 'moseph',
      ephe_path: './ephe',
      house_system: 'whole_sign',
      node_mode: 'TRUE_NODE',
    },
    time: {
      local_iso: local.localIso,
      utc_iso: local.utcIso,
      timezone: req.timezone,
      utc_offset: local.offsetStr,
      utc_offset_seconds: local.offsetSeconds,
      is_dst: local.isDst,
      jd_ut: roundTo(jdUt, 8),
      transit_at_utc: transitIso,
      transit_jd_ut: roundTo(transitJdUt, 8),
    },
    ayanamsa: {
      mode: req.ayanamsa,
      sid_mode_id: SID_MODE_IDS[req.ayanamsa],
      value_deg: roundTo(ayanVal, 6),
      value_dms: formatDms(ayanVal),
    },
    lagna,
    houses,
    planets,
    dasha,
    transits,
    transit_factors,
  };
}

const AYANAMSA_LABELS: Record<AyanamsaMode, string> = {
  lahiri: 'Lahiri (Chitrapaksha)',
  raman: 'B.V. Raman',
  kp: 'KP (Krishnamurti)',
  fagan_bradley: 'Fagan-Bradley',
  yukteshwar: 'Sri Yukteshwar',
};

const PLANET_ABBR: Record<string, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mercury: 'Me',
  Venus: 'Ve',
  Mars: 'Ma',
  Jupiter: 'Ju',
  Saturn: 'Sa',
  Rahu: 'Ra',
  Ketu: 'Ke',
};

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 10 && mod100 <= 20) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function toIsoMs(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : new Date().toISOString();
}

export function computeContractChartKey(req: KundliRequest): string {
  const hhmm = req.time.slice(0, 5).replace(':', '');
  const tzSlug = req.timezone.trim().replace(/\//g, '-');
  const altRounded = Math.round(req.altitude * 10) / 10;
  const altStr = Number.isInteger(altRounded) ? String(altRounded) : String(altRounded);
  return `kundli_${req.date}_${hhmm}_${req.latitude.toFixed(4)}_${req.longitude.toFixed(4)}_${altStr}_${tzSlug}_${req.ayanamsa}`;
}

export function toContractResponse(
  preview: KundliResponse,
  options?: { epheMode?: 'remote' | 'local'; epheVersion?: string; calculatedAt?: string }
): KundliContractResponse {
  const epheMode = options?.epheMode ?? 'local';
  const epheVersion = options?.epheVersion ?? 'Meeus analytical preview';
  const calculatedAt = options?.calculatedAt ?? new Date().toISOString();
  const altRounded = Math.round(preview.input.altitude * 10) / 10;

  const activeMd = preview.dasha.timeline.find((m) => m.is_active) ?? null;
  let activeAd: { lord: string; start_date: string; end_date: string } | null = null;
  if (activeMd) {
    const ad = activeMd.antardashas.find((a) => a.is_active);
    if (ad) {
      activeAd = {
        lord: ad.lord,
        start_date: ad.start_utc.slice(0, 10),
        end_date: ad.end_utc.slice(0, 10),
      };
    }
  }

  return {
    ephe_mode: epheMode,
    ephe_version: epheVersion,
    chart_key: computeContractChartKey(preview.input),
    calculated_at: calculatedAt,
    utc_datetime: toIsoMs(preview.time.utc_iso),
    julian_day_ut: roundTo(preview.time.jd_ut, 6),
    ayanamsa: {
      id: preview.ayanamsa.mode,
      label: AYANAMSA_LABELS[preview.ayanamsa.mode],
      value_deg: roundTo(preview.ayanamsa.value_deg, 5),
    },
    native: {
      name: preview.input.name,
      date: preview.input.date,
      time: preview.input.time,
      place: preview.input.place,
      latitude: preview.input.latitude,
      longitude: preview.input.longitude,
      altitude: altRounded,
      timezone: preview.input.timezone,
    },
    lagna: {
      longitude: roundTo(preview.lagna.lon, 4),
      rashi_index: preview.lagna.rashi_index,
      rashi: preview.lagna.rashi,
      nakshatra: preview.lagna.nakshatra,
      pada: preview.lagna.pada,
      degree_in_sign: roundTo(preview.lagna.deg_in_rashi, 4),
    },
    planets: preview.planets.map((p) => ({
      id: p.name.toLowerCase(),
      name: p.name,
      abbr: PLANET_ABBR[p.name] ?? p.name.slice(0, 2),
      longitude: roundTo(p.lon, 4),
      rashi_index: p.rashi_index,
      rashi: p.rashi,
      degree_in_sign: roundTo(p.deg_in_rashi, 4),
      nakshatra: p.nakshatra,
      pada: p.pada,
      house: p.house,
      retrograde: p.retrograde,
      speed_deg_per_day: roundTo(p.speed, 4),
    })),
    houses: preview.houses.map((h) => ({
      house: h.house,
      rashi_index: h.rashi_index,
      rashi: h.rashi,
      cusp_longitude: h.house === 1 ? roundTo(preview.lagna.lon, 4) : h.cusp_deg,
    })),
    dasha: {
      system: 'Vimshottari',
      moon_nakshatra_lord: preview.dasha.moon_nakshatra_lord,
      current_mahadasha: activeMd
        ? {
            lord: activeMd.lord,
            start_date: activeMd.start_utc.slice(0, 10),
            end_date: activeMd.end_utc.slice(0, 10),
          }
        : null,
      current_antardasha: activeAd,
      mahadasha_timeline: preview.dasha.timeline.map((m) => ({
        lord: m.lord,
        start_date: m.start_utc.slice(0, 10),
        end_date: m.end_utc.slice(0, 10),
        duration_years: roundTo(m.duration_years, 2),
        is_current: m.is_active,
      })),
    },
    transits: {
      as_of_date: preview.time.transit_at_utc.slice(0, 10),
      notes: preview.transits.map((t) => {
        const motionPhrase = t.retrograde && t.name !== 'Rahu' && t.name !== 'Ketu' ? 'retrograde ' : '';
        return {
          planet: t.name,
          rashi: t.rashi,
          house_from_lagna: t.house_from_lagna,
          house_from_moon: t.house_from_moon,
          retrograde: t.retrograde,
          summary: `Transit ${motionPhrase}${t.name} activates the ${ordinal(t.house_from_lagna)} house axis from Lagna (${t.rashi}, ${ordinal(t.house_from_moon)} from Moon).`,
        };
      }),
    },
  };
}

export function mergeContractIntoPreview(
  basePreview: KundliResponse,
  contract: KundliContractResponse
): KundliResponse {
  const lagnaNak = lonToNakshatra(contract.lagna.longitude);
  const lagnaRashi = RASHIS[contract.lagna.rashi_index] ?? RASHIS[0];
  const lagna: LagnaInfo = {
    ...basePreview.lagna,
    lon: contract.lagna.longitude,
    deg_in_rashi: contract.lagna.degree_in_sign,
    deg_dms: formatDms(contract.lagna.degree_in_sign),
    rashi_index: contract.lagna.rashi_index,
    rashi: contract.lagna.rashi,
    rashi_sanskrit: lagnaRashi[1],
    nakshatra_index: lagnaNak.nakshatra_index,
    nakshatra: contract.lagna.nakshatra,
    pada: contract.lagna.pada,
    nakshatra_lord: lagnaNak.nakshatra_lord,
    cusps_deg: contract.houses.map((h) => h.cusp_longitude),
  };

  const planets: PlanetPosition[] = contract.planets.map((p) => {
    const rTuple = RASHIS[p.rashi_index] ?? RASHIS[0];
    const nInfo = lonToNakshatra(p.longitude);
    return {
      name: p.name,
      body_id: BODY_IDS[p.name] ?? null,
      lon: p.longitude,
      deg_in_rashi: p.degree_in_sign,
      deg_dms: formatDms(p.degree_in_sign),
      rashi_index: p.rashi_index,
      rashi: p.rashi,
      rashi_sanskrit: rTuple[1],
      nakshatra_index: nInfo.nakshatra_index,
      nakshatra: p.nakshatra,
      pada: p.pada,
      nakshatra_lord: nInfo.nakshatra_lord,
      house: p.house,
      speed: p.speed_deg_per_day,
      retrograde: p.retrograde,
      is_derived: p.id === 'ketu',
    };
  });

  const houses: HouseInfo[] = contract.houses.map((h) => {
    const rTuple = RASHIS[h.rashi_index] ?? RASHIS[0];
    return {
      house: h.house,
      rashi_index: h.rashi_index,
      rashi: h.rashi,
      rashi_sanskrit: rTuple[1],
      lord: rTuple[2],
      cusp_deg: h.cusp_longitude,
      planets: planets.filter((p) => p.house === h.house).map((p) => p.name),
    };
  });

  return {
    ...basePreview,
    chart_key: contract.chart_key,
    input: {
      ...basePreview.input,
      ...contract.native,
      ayanamsa: contract.ayanamsa.id,
    },
    time: {
      ...basePreview.time,
      utc_iso: contract.utc_datetime,
      jd_ut: contract.julian_day_ut,
    },
    ayanamsa: {
      ...basePreview.ayanamsa,
      mode: contract.ayanamsa.id,
      value_deg: contract.ayanamsa.value_deg,
      value_dms: formatDms(contract.ayanamsa.value_deg),
    },
    lagna,
    planets,
    houses,
    dasha: {
      ...basePreview.dasha,
      moon_nakshatra_lord: contract.dasha.moon_nakshatra_lord,
      active_mahadasha: contract.dasha.current_mahadasha?.lord ?? basePreview.dasha.active_mahadasha,
      active_antardasha: contract.dasha.current_antardasha?.lord ?? basePreview.dasha.active_antardasha,
    },
  };
}
