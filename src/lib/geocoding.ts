/**
 * Free, key-less place geocoding via Open-Meteo Geocoding API.
 * Resolves place name -> latitude, longitude, elevation (altitude m), and IANA timezone.
 */

export interface PlaceResult {
  name: string;
  admin1: string | null;
  country: string | null;
  country_code: string | null;
  label: string;
  latitude: number;
  longitude: number;
  altitude: number;
  timezone: string;
  source: 'open-meteo';
}

const OPEN_METEO_GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';

export function formatPlaceLabel(item: {
  name?: unknown;
  admin1?: unknown;
  country?: unknown;
}): string {
  const parts: string[] = [];
  for (const val of [item.name, item.admin1, item.country]) {
    if (typeof val === 'string') {
      const cleaned = val.trim();
      if (cleaned && !parts.includes(cleaned)) {
        parts.push(cleaned);
      }
    }
  }
  return parts.length > 0 ? parts.join(', ') : 'Unknown location';
}

function isValidIanaTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function parseOpenMeteoResults(payload: unknown): PlaceResult[] {
  if (!payload || typeof payload !== 'object') return [];
  const rawResults = (payload as { results?: unknown }).results;
  if (!Array.isArray(rawResults)) return [];

  const parsed: PlaceResult[] = [];
  for (const entry of rawResults) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const lat = item.latitude;
    const lon = item.longitude;
    const tzRaw = item.timezone;
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;
    if (typeof tzRaw !== 'string' || !tzRaw.trim()) continue;
    const tz = tzRaw.trim();
    if (!isValidIanaTimezone(tz)) continue;

    const elevRaw = item.elevation;
    const clampedAlt =
      typeof elevRaw === 'number' && Number.isFinite(elevRaw)
        ? Math.max(-500, Math.min(10000, elevRaw))
        : 0;

    parsed.push({
      name: typeof item.name === 'string' ? item.name.trim() : '',
      admin1: typeof item.admin1 === 'string' && item.admin1.trim() ? item.admin1.trim() : null,
      country: typeof item.country === 'string' && item.country.trim() ? item.country.trim() : null,
      country_code:
        typeof item.country_code === 'string' && item.country_code.trim()
          ? item.country_code.trim()
          : null,
      label: formatPlaceLabel(item),
      latitude: Math.round(lat * 100000) / 100000,
      longitude: Math.round(lon * 100000) / 100000,
      altitude: Math.round(clampedAlt * 10) / 10,
      timezone: tz,
      source: 'open-meteo',
    });
  }
  return parsed;
}

export async function searchPlaces(
  query: string,
  options?: { count?: number; signal?: AbortSignal }
): Promise<PlaceResult[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) {
    throw new Error('Enter at least 2 characters to look up a place.');
  }
  if (cleaned.length > 120) {
    throw new Error('Place query must be 120 characters or fewer.');
  }
  const count = Math.max(1, Math.min(10, Math.round(options?.count ?? 6)));
  const url = new URL(OPEN_METEO_GEOCODE_URL);
  url.searchParams.set('name', cleaned);
  url.searchParams.set('count', String(count));
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: options?.signal,
  });
  if (!response.ok) {
    throw new Error(`Geocoding service returned HTTP ${response.status}.`);
  }
  const data = await response.json();
  return parseOpenMeteoResults(data);
}
