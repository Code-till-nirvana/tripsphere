export async function searchFlights({ origin, destination, date, returnDate = '', signal }, fetcher = fetch) {
  const params = new URLSearchParams({ origin, destination, date });
  if (returnDate) params.set('returnDate', returnDate);
  const response = await fetcher(`/api/flights?${params}`, { signal, headers: { Accept: 'application/json' } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Flight search is unavailable.');
  return data;
}

