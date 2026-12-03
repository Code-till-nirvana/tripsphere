export async function searchBuses({ origin, destination, date, busType = 'Any type', signal }, fetcher = fetch) {
  const params = new URLSearchParams({ origin, destination, date, busType });
  const response = await fetcher(`/api/buses?${params}`, { signal, headers: { Accept: 'application/json' } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Bus search is unavailable.');
  return data;
}

