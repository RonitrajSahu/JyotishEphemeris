import mainPy from '../../app/main.py?raw';
import ephemerisPy from '../../app/ephemeris.py?raw';
import dashaPy from '../../app/dasha.py?raw';
import transitsPy from '../../app/transits.py?raw';
import geocodingPy from '../../app/geocoding.py?raw';
import schemasPy from '../../app/schemas.py?raw';
import requirementsTxt from '../../requirements.txt?raw';
import testsPy from '../../tests/test_kundli.py?raw';
import readmeMd from '../../README.md?raw';
import opsManualMd from '../../OPERATIONS_MANUAL.md?raw';
import envExample from '../../.env.example?raw';
import type { AyanamsaMode, KundliRequest } from '../lib/ephemerisEngine';

export interface ChartPreset {
  id: string;
  label: string;
  note: string;
  request: KundliRequest;
}

export const DEFAULT_TRANSIT_UTC = '2026-12-20T14:26:00Z';

export const CHART_PRESETS: ChartPreset[] = [
  {
    id: 'delhi_2024_retro',
    label: 'Delhi 2024 (Retro Saturn)',
    note: 'IST +05:30 · Retrograde Saturn & Mercury fixture',
    request: {
      name: 'New Delhi Reference Chart',
      date: '2024-08-15',
      time: '14:30:00',
      place: 'New Delhi, India',
      latitude: 28.6139,
      longitude: 77.209,
      altitude: 216,
      timezone: 'Asia/Kolkata',
      ayanamsa: 'lahiri',
      transit_at_utc: DEFAULT_TRANSIT_UTC,
    },
  },
  {
    id: 'india_1947_ist',
    label: 'India 1947 Independence',
    note: 'Historical IST +05:30 -> 1947-08-14T18:30:00Z',
    request: {
      name: 'Independent India',
      date: '1947-08-15',
      time: '00:00:00',
      place: 'New Delhi, India',
      latitude: 28.6139,
      longitude: 77.209,
      altitude: 216,
      timezone: 'Asia/Kolkata',
      ayanamsa: 'lahiri',
      transit_at_utc: DEFAULT_TRANSIT_UTC,
    },
  },
  {
    id: 'ist_1943_wartime',
    label: 'Kolkata 1943 (War Time)',
    note: 'Historical +06:30 offset (not hardcoded +05:30)',
    request: {
      name: 'Wartime IST Fixture',
      date: '1943-05-01',
      time: '12:00:00',
      place: 'Kolkata, India',
      latitude: 22.5726,
      longitude: 88.3639,
      altitude: 9,
      timezone: 'Asia/Kolkata',
      ayanamsa: 'lahiri',
      transit_at_utc: DEFAULT_TRANSIT_UTC,
    },
  },
  {
    id: 'nyc_2024_edt',
    label: 'New York 2024 (EDT)',
    note: 'Summer DST UTC-04:00 fixture',
    request: {
      name: 'NYC Summer DST',
      date: '2024-07-04',
      time: '12:00:00',
      place: 'New York, USA',
      latitude: 40.7128,
      longitude: -74.006,
      altitude: 10,
      timezone: 'America/New_York',
      ayanamsa: 'kp',
      transit_at_utc: DEFAULT_TRANSIT_UTC,
    },
  },
];

export const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export const AYANAMSA_OPTIONS: Array<{ value: AyanamsaMode; label: string; sweConst: string }> = [
  { value: 'lahiri', label: 'Lahiri (Chitrapaksha)', sweConst: 'SIDM_LAHIRI' },
  { value: 'kp', label: 'KP (Krishnamurti)', sweConst: 'SIDM_KRISHNAMURTI' },
  { value: 'raman', label: 'B.V. Raman', sweConst: 'SIDM_RAMAN' },
  { value: 'fagan_bradley', label: 'Fagan-Bradley', sweConst: 'SIDM_FAGAN_BRADLEY' },
  { value: 'yukteshwar', label: 'Sri Yukteshwar', sweConst: 'SIDM_YUKTESHWAR' },
];

export interface ServiceFile {
  path: string;
  role: string;
  language: string;
  content: string;
}

export const SERVICE_FILES: ServiceFile[] = [
  { path: 'app/main.py', role: 'FastAPI routes, CORS (localhost:3000), error boundaries', language: 'python', content: mainPy },
  { path: 'app/ephemeris.py', role: 'Thread-safe Swiss Ephemeris engine, SWE_LOCK, chart_key', language: 'python', content: ephemerisPy },
  { path: 'app/dasha.py', role: 'Vimshottari Mahadasha & Antardasha window calculator', language: 'python', content: dashaPy },
  { path: 'app/transits.py', role: 'Gochar transit notes relative to Lagna and Moon', language: 'python', content: transitsPy },
  { path: 'app/geocoding.py', role: 'Open-Meteo lookup for lat, lon, elevation & timezone', language: 'python', content: geocodingPy },
  { path: 'app/schemas.py', role: 'Strict Pydantic v2 request/response contracts', language: 'python', content: schemasPy },
  { path: 'tests/test_kundli.py', role: 'Pytest fixtures for IST/DST, contract shape & Ketu', language: 'python', content: testsPy },
  { path: 'requirements.txt', role: 'Python package dependencies (incl. tzdata)', language: 'text', content: requirementsTxt },
  { path: '.env.example', role: 'SWE_EPHE_PATH, CORS origin & port variables', language: 'dotenv', content: envExample },
  { path: 'README.md', role: 'Full repository & component documentation', language: 'markdown', content: readmeMd },
  { path: 'OPERATIONS_MANUAL.md', role: 'Local & remote run, deploy, monitor & troubleshoot manual', language: 'markdown', content: opsManualMd },
];
