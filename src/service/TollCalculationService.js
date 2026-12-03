export async function getTollQuote(route, vehicleType, { signal, fetcher = fetch } = {}) {
  if (!Array.isArray(route?.coordinates) || route.coordinates.length < 2) {
    return { available: false, complete: false, plazas: [], reason: 'A road route is required before toll coverage can be checked.' };
  }
  const response = await fetcher('/api/tolls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ coordinates: route.coordinates, vehicleType }),
    signal
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Toll information could not be checked.');
  return data;
}

