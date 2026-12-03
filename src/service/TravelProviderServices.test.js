/* global process */
import test from 'node:test';
import assert from 'node:assert/strict';
import fuelHandler from '../../api/fuel.js';
import tollHandler from '../../api/tolls.js';
import busHandler from '../../api/buses.js';
import flightHandler from '../../api/flights.js';
import { getFuelPrices } from './FuelPriceService.js';
import { getTollQuote } from './TollCalculationService.js';

function responseRecorder() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; }
  };
}

test('missing fuel provider returns unavailable rather than a guessed price', async () => {
  const previous = process.env.FUEL_PRICE_API_URL;
  delete process.env.FUEL_PRICE_API_URL;
  try {
    const res = responseRecorder();
    await fuelHandler({ query: { city: 'Bhopal' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.available, false);
    assert.deepEqual(res.payload.prices, {});
    assert.match(res.payload.reason, /No verified fuel-price provider/);
  } finally {
    if (previous !== undefined) process.env.FUEL_PRICE_API_URL = previous;
  }
});

test('missing toll provider leaves toll coverage incomplete and total null', async () => {
  const previous = process.env.TOLL_PRICE_API_URL;
  delete process.env.TOLL_PRICE_API_URL;
  try {
    const res = responseRecorder();
    await tollHandler({ method: 'POST', body: { coordinates: [[77, 23], [72, 19]], vehicleType: 'petrol' } }, res);
    assert.equal(res.payload.complete, false);
    assert.equal(res.payload.total, null);
    assert.deepEqual(res.payload.plazas, []);
  } finally {
    if (previous !== undefined) process.env.TOLL_PRICE_API_URL = previous;
  }
});

test('bus and flight adapters disclose unavailable provider state without sample inventory', async () => {
  const previous = {
    base: process.env.ETRAVELSMART_API_BASE_URL,
    username: process.env.ETRAVELSMART_USERNAME,
    password: process.env.ETRAVELSMART_PASSWORD,
    flights: process.env.FLIGHT_SEARCH_API_URL
  };
  delete process.env.ETRAVELSMART_API_BASE_URL;
  delete process.env.ETRAVELSMART_USERNAME;
  delete process.env.ETRAVELSMART_PASSWORD;
  delete process.env.FLIGHT_SEARCH_API_URL;
  try {
    const bus = responseRecorder();
    await busHandler({ query: { origin: 'Bhopal', destination: 'Mumbai', date: '2026-12-17' } }, bus);
    assert.equal(bus.payload.available, false);
    assert.deepEqual(bus.payload.buses, []);
    const flight = responseRecorder();
    await flightHandler({ query: { origin: 'Bhopal', destination: 'Mumbai', date: '2026-12-17' } }, flight);
    assert.equal(flight.payload.available, false);
    assert.deepEqual(flight.payload.flights, []);
  } finally {
    if (previous.base !== undefined) process.env.ETRAVELSMART_API_BASE_URL = previous.base;
    if (previous.username !== undefined) process.env.ETRAVELSMART_USERNAME = previous.username;
    if (previous.password !== undefined) process.env.ETRAVELSMART_PASSWORD = previous.password;
    if (previous.flights !== undefined) process.env.FLIGHT_SEARCH_API_URL = previous.flights;
  }
});

test('fuel client passes through provider unavailability and never caches it', async () => {
  let calls = 0;
  const result = await getFuelPrices('Bhopal', { fetcher: async () => {
    calls += 1;
    return { ok: true, json: async () => ({ available: false, prices: {}, reason: 'Provider unavailable' }) };
  } });
  assert.equal(result.available, false);
  assert.deepEqual(result.prices, {});
  assert.equal(calls, 1);
});

test('toll client rejects a missing route instead of asking a provider', async () => {
  let calls = 0;
  const result = await getTollQuote({ coordinates: [] }, 'petrol', { fetcher: async () => { calls += 1; } });
  assert.equal(result.complete, false);
  assert.equal(result.total, undefined);
  assert.equal(calls, 0);
});

