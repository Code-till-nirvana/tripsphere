const KEY = 'tripsphere_trips';
let memoryCache = null;

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) {
      memoryCache = null;
    }
  });
}

function readFromStorage() {
  if (memoryCache !== null) return memoryCache;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    memoryCache = Array.isArray(parsed) ? parsed : [];
  } catch {
    memoryCache = [];
  }
  return memoryCache;
}

function writeToStorage(trips) {
  memoryCache = trips;
  localStorage.setItem(KEY, JSON.stringify(trips));
}

export function getTrips() {
  return readFromStorage();
}

export function saveTrip(trip) {
  const all = [trip, ...readFromStorage()];
  writeToStorage(all);
  return trip;
}

export function getTrip(id) {
  return readFromStorage().find((t) => String(t.id) === String(id)) || null;
}

export function updateTrip(id, patch) {
  const current = readFromStorage();
  const index = current.findIndex((t) => String(t.id) === String(id));
  if (index < 0) return null;
  const next = current.slice();
  next[index] = { ...next[index], ...patch, updatedAt: new Date().toISOString() };
  writeToStorage(next);
  return next[index];
}

export function deleteTrip(id) {
  const all = readFromStorage().filter((t) => String(t.id) !== String(id));
  writeToStorage(all);
  return true;
}

export function deleteTrips(ids = []) {
  const remove = new Set(ids.map(String));
  const all = readFromStorage().filter((t) => !remove.has(String(t.id)));
  writeToStorage(all);
  return true;
}
