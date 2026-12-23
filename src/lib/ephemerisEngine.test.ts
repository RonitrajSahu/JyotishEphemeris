import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChartKey,
  computeContractChartKey,
  computeKundliPreview,
  computeVimshottariDasha,
  formatDms,
  localToUtc,
  normalizeDeg,
  sha256Hex,
  toContractResponse,
  validateKundliRequest,
} from './ephemerisEngine';

test('historical IST 1947 converts to 1947-08-14T18:30:00Z', () => {
  const res = localToUtc('1947-08-15', '00:00:00', 'Asia/Kolkata');
  assert.equal(res.offsetStr, '+05:30');
  assert.equal(res.offsetSeconds, 19800);
  assert.equal(res.isDst, false);
  assert.equal(res.utcIso, '1947-08-14T18:30:00Z');
});

test('historical wartime IST 1943 resolves +06:30 rather than hardcoded +05:30', () => {
  const res = localToUtc('1943-05-01', '12:00', 'Asia/Kolkata');
  assert.equal(res.offsetStr, '+06:30');
  assert.equal(res.utcIso, '1943-05-01T05:30:00Z');
});

test('New York switches cleanly between EDT and EST', () => {
  const summer = localToUtc('2024-07-04', '12:00', 'America/New_York');
  assert.equal(summer.offsetStr, '-04:00');
  assert.equal(summer.isDst, true);
  assert.equal(summer.utcIso, '2024-07-04T16:00:00Z');

  const winter = localToUtc('2024-01-15', '12:00', 'America/New_York');
  assert.equal(winter.offsetStr, '-05:00');
  assert.equal(winter.isDst, false);
  assert.equal(winter.utcIso, '2024-01-15T17:00:00Z');
});

test('sha256Hex matches standard NIST vector for "abc"', () => {
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('Ketu is always exact +180 opposition from Rahu and retrograde mirrors speed', () => {
  const chart = computeKundliPreview({
    name: 'Retrograde Fixture',
    date: '2024-08-15',
    time: '14:30:00',
    place: 'New Delhi, India',
    latitude: 28.6139,
    longitude: 77.209,
    altitude: 216,
    timezone: 'Asia/Kolkata',
    ayanamsa: 'lahiri',
    transit_at_utc: '2026-12-20T12:00:00Z',
  });

  assert.equal(chart.planets.length, 9);
  const rahu = chart.planets.find((p) => p.name === 'Rahu')!;
  const ketu = chart.planets.find((p) => p.name === 'Ketu')!;
  assert.ok(Math.abs(ketu.lon - normalizeDeg(rahu.lon + 180)) < 1e-4);
  assert.equal(ketu.is_derived, true);
  assert.equal(ketu.retrograde, rahu.retrograde);
  assert.equal((ketu.rashi_index - rahu.rashi_index + 12) % 12, 6);

  for (const p of chart.planets) {
    assert.equal(p.retrograde, p.speed < 0);
  }
  const saturn = chart.planets.find((p) => p.name === 'Saturn')!;
  assert.equal(saturn.retrograde, true);
});

test('chart_key is deterministic and reacts to ayanamsa and altitude changes', () => {
  const k1 = computeChartKey(2460537.875, 28.6139, 77.209, 216, 'lahiri', 'whole_sign', 'moseph');
  const k2 = computeChartKey(2460537.875, 28.6139, 77.209, 216, 'lahiri', 'whole_sign', 'moseph');
  const kKp = computeChartKey(2460537.875, 28.6139, 77.209, 216, 'kp', 'whole_sign', 'moseph');
  const kAlt = computeChartKey(2460537.875, 28.6139, 77.209, 500, 'lahiri', 'whole_sign', 'moseph');
  assert.equal(k1.length, 64);
  assert.equal(k1, k2);
  assert.notEqual(k1, kKp);
  assert.notEqual(k1, kAlt);
});

test('toContractResponse matches exact requested JSON schema and readable chart_key', () => {
  const req = {
    name: 'Aarav Sharma',
    date: '1994-08-15',
    time: '09:42',
    place: 'New Delhi, India',
    latitude: 28.6139,
    longitude: 77.209,
    altitude: 216,
    timezone: 'Asia/Kolkata',
    ayanamsa: 'lahiri' as const,
    transit_at_utc: '2026-12-20T05:54:27Z',
  };
  assert.equal(
    computeContractChartKey(req),
    'kundli_1994-08-15_0942_28.6139_77.2090_216_Asia-Kolkata_lahiri'
  );

  const preview = computeKundliPreview(req);
  const contract = toContractResponse(preview, {
    epheMode: 'remote',
    epheVersion: 'Swiss Ephemeris 2.10.03',
    calculatedAt: '2026-12-20T05:54:27.000Z',
  });

  assert.deepEqual(Object.keys(contract), [
    'ephe_mode',
    'ephe_version',
    'chart_key',
    'calculated_at',
    'utc_datetime',
    'julian_day_ut',
    'ayanamsa',
    'native',
    'lagna',
    'planets',
    'houses',
    'dasha',
    'transits',
  ]);
  assert.equal(contract.ephe_mode, 'remote');
  assert.equal(contract.utc_datetime, '1994-08-15T04:12:00.000Z');
  assert.equal(contract.ayanamsa.id, 'lahiri');
  assert.equal(contract.ayanamsa.label, 'Lahiri (Chitrapaksha)');
  assert.equal(contract.native.altitude, 216);
  assert.equal(contract.houses.length, 12);
  assert.equal(contract.houses[0].cusp_longitude, contract.lagna.longitude);
  assert.equal(contract.planets[0].id, 'sun');
  assert.equal(contract.planets[0].abbr, 'Su');
  assert.equal(contract.dasha.system, 'Vimshottari');
  assert.equal(contract.dasha.mahadasha_timeline.length, 9);
  assert.equal(contract.transits.as_of_date, '2026-12-20');
  assert.equal(contract.transits.notes.length, 9);
});

test('Vimshottari dasha covers 120 years minus elapsed birth balance', () => {
  const birth = Date.UTC(1990, 0, 1, 0, 0, 0);
  const ref = Date.UTC(2026, 5, 15, 0, 0, 0);
  const dasha = computeVimshottariDasha(40 + (360 / 27) * 0.5, birth, ref);
  assert.equal(dasha.moon_nakshatra, 'Rohini');
  assert.equal(dasha.moon_nakshatra_lord, 'Moon');
  assert.ok(Math.abs(dasha.balance_years_at_birth - 5) < 0.001);
  assert.equal(dasha.timeline.length, 9);
  const sum = dasha.timeline.reduce((acc, m) => acc + m.duration_years, 0);
  assert.ok(Math.abs(sum - 115) < 0.05);
  assert.ok(dasha.active_mahadasha !== null);
  assert.ok(dasha.active_antardasha !== null);
});

test('formatDms handles rounding rollover cleanly', () => {
  assert.equal(formatDms(15.5), '015°30\'00.00"');
  assert.equal(formatDms(29.999999), '030°00\'00.00"');
});

test('validateKundliRequest rejects invalid timezone and coordinates', () => {
  const errs = validateKundliRequest({
    name: '',
    date: '2024-02-30',
    time: '25:99',
    place: 'Test',
    latitude: 120,
    longitude: -200,
    altitude: 0,
    timezone: 'Mars/Olympus_Mons',
    ayanamsa: 'lahiri',
  });
  assert.ok(errs.length >= 5);
});
