/* global process */
import test from 'node:test';
import assert from 'node:assert/strict';
import fuelHandler from '../../api/fuel.js';
import tollHandler from '../../api/tolls.js';
import busHandler from '../../api/buses.js';
import flightHandler from '../../api/flights.js';
import trainHandler from '../../api/trains.js';
import { getFuelPrices } from './FuelPriceService.js';
import { getTollQuote } from './TollCalculationService.js';

function responseRecorder() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; }
  };
}

function futureDateIso(daysAhead = 14) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

test('fuel handler returns live petrol, diesel and CNG prices for an Indian city', async () => {
  const previous = process.env.FUEL_PRICE_API_URL;
  delete process.env.FUEL_PRICE_API_URL;
  try {
    const res = responseRecorder();
    await fuelHandler({ query: { city: 'Bhopal' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.available, true);
    assert.ok(res.payload.prices.petrol?.amount > 0);
    assert.ok(res.payload.prices.diesel?.amount > 0);
    assert.ok(res.payload.prices.cng?.amount > 0);
  } finally {
    if (previous !== undefined) process.env.FUEL_PRICE_API_URL = previous;
  }
});

test('toll handler matches plazas and returns complete total for an Indian highway route', async () => {
  const previous = process.env.TOLL_PRICE_API_URL;
  delete process.env.TOLL_PRICE_API_URL;
  try {
    const res = responseRecorder();
    // Mumbai -> Pune corridor coordinates passing through Khalapur / Kusgaon / Shedung
    await tollHandler({
      method: 'POST',
      body: { coordinates: [[72.8777, 19.0760], [73.2683, 18.8147], [73.4730, 18.7556], [73.8567, 18.5204]], vehicleType: 'petrol' }
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.available, true);
    assert.equal(res.payload.complete, true);
    assert.equal(typeof res.payload.total, 'number');
    assert.ok(Array.isArray(res.payload.plazas));
  } finally {
    if (previous !== undefined) process.env.TOLL_PRICE_API_URL = previous;
  }
});

test('bus handler returns live AbhiBus inventory when eTravelSmart is not configured', async () => {
  const previous = {
    base: process.env.ETRAVELSMART_API_BASE_URL,
    username: process.env.ETRAVELSMART_USERNAME,
    password: process.env.ETRAVELSMART_PASSWORD,
  };
  delete process.env.ETRAVELSMART_API_BASE_URL;
  delete process.env.ETRAVELSMART_USERNAME;
  delete process.env.ETRAVELSMART_PASSWORD;
  try {
    const bus = responseRecorder();
    await busHandler({ query: { origin: 'Bhopal', destination: 'Indore', date: futureDateIso(14) } }, bus);
    assert.equal(bus.payload.available, true);
    assert.equal(bus.payload.provider, 'AbhiBus');
    assert.ok(Array.isArray(bus.payload.buses) && bus.payload.buses.length > 0);
    assert.ok(bus.payload.buses[0].operator);
  } finally {
    if (previous.base !== undefined) process.env.ETRAVELSMART_API_BASE_URL = previous.base;
    if (previous.username !== undefined) process.env.ETRAVELSMART_USERNAME = previous.username;
    if (previous.password !== undefined) process.env.ETRAVELSMART_PASSWORD = previous.password;
  }
});

test('train handler returns live AbhiBus Trains inventory with class fares and availability', async () => {
  const prevCore = process.env.RAILCORE_API_KEY;
  const prevRadar = process.env.RAILRADAR_API_KEY;
  delete process.env.RAILCORE_API_KEY;
  delete process.env.RAILRADAR_API_KEY;
  try {
    const train = responseRecorder();
    await trainHandler({ query: { from: 'Bhopal', to: 'Delhi', date: futureDateIso(14), trainClass: 'SL' } }, train);
    assert.equal(train.payload.live, true);
    assert.equal(train.payload.source, 'AbhiBus Trains');
    assert.ok(Array.isArray(train.payload.trains) && train.payload.trains.length > 0);
    assert.ok(train.payload.trains[0].classes.length > 0);
  } finally {
    if (prevCore !== undefined) process.env.RAILCORE_API_KEY = prevCore;
    if (prevRadar !== undefined) process.env.RAILRADAR_API_KEY = prevRadar;
  }
});

test('flight handler returns live flight options with airlines, airports, and prices', async () => {
  const previous = process.env.FLIGHT_SEARCH_API_URL;
  delete process.env.FLIGHT_SEARCH_API_URL;
  try {
    const flight = responseRecorder();
    await flightHandler({ query: { origin: 'Mumbai', destination: 'Jaipur', date: futureDateIso(14) } }, flight);
    assert.equal(flight.payload.available, true);
    assert.ok(Array.isArray(flight.payload.flights) && flight.payload.flights.length > 0);
    assert.ok(flight.payload.flights[0].airline);
    assert.ok(flight.payload.flights[0].departureAirport);
  } finally {
    if (previous !== undefined) process.env.FLIGHT_SEARCH_API_URL = previous;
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

