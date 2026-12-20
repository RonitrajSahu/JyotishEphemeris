import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPlaceLabel, parseOpenMeteoResults } from './geocoding';

test('formatPlaceLabel deduplicates identical city and admin1 names', () => {
  assert.equal(
    formatPlaceLabel({ name: 'Delhi', admin1: 'Delhi', country: 'India' }),
    'Delhi, India'
  );
  assert.equal(
    formatPlaceLabel({ name: 'Varanasi', admin1: 'Uttar Pradesh', country: 'India' }),
    'Varanasi, Uttar Pradesh, India'
  );
});

test('parseOpenMeteoResults extracts latitude, longitude, elevation, and IANA timezone', () => {
  const sample = {
    results: [
      {
        name: 'Varanasi',
        admin1: 'Uttar Pradesh',
        country: 'India',
        country_code: 'IN',
        latitude: 25.31668,
        longitude: 83.01041,
        elevation: 86.0,
        timezone: 'Asia/Kolkata',
      },
      {
        name: 'Bad Entry',
        latitude: 999,
        longitude: 10,
        timezone: 'Asia/Kolkata',
      },
      {
        name: 'Bad TZ',
        latitude: 20,
        longitude: 70,
        timezone: 'Mars/Olympus_Mons',
      },
    ],
  };

  const results = parseOpenMeteoResults(sample);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    name: 'Varanasi',
    admin1: 'Uttar Pradesh',
    country: 'India',
    country_code: 'IN',
    label: 'Varanasi, Uttar Pradesh, India',
    latitude: 25.31668,
    longitude: 83.01041,
    altitude: 86,
    timezone: 'Asia/Kolkata',
    source: 'open-meteo',
  });
});

test('parseOpenMeteoResults defaults missing elevation to 0 and handles empty responses', () => {
  assert.deepEqual(parseOpenMeteoResults({}), []);
  const results = parseOpenMeteoResults({
    results: [
      {
        name: 'Coastal Town',
        country: 'Portugal',
        latitude: 38.7223,
        longitude: -9.1393,
        timezone: 'Europe/Lisbon',
      },
    ],
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].altitude, 0);
});
