function formatLocalDate(value) {
  if (!value) return '';
  const raw = String(value).slice(0, 10);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function addCalendarDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function safeExternalUrl(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : fallback;
  } catch {
    return fallback;
  }
}

export function buildHotelProviderLinks(hotel, destination = '', trip) {
  const safeDestination = String(destination || '');
  const selection = trip?.userSelection || {};
  const start = formatLocalDate(
    selection.startDate || selection.start_date || selection.fromDate || selection.checkin
  );
  const explicitEnd = formatLocalDate(
    selection.endDate || selection.end_date || selection.returnDate || selection.checkout || selection.toDate
  );
  const duration = Math.max(1, Number(selection.noOfDays || selection.days || selection.duration) || 1);
  // Ensure at least 1 night between check-in and check-out
  const minNights = Math.max(1, duration - 1);
  const checkout = start
    ? explicitEnd && explicitEnd > start
      ? explicitEnd
      : addCalendarDays(start, minNights)
    : '';
  const checkin = start;
  const guests = Math.max(
    1,
    Number(String(selection.traveler?.label || selection.traveler || '').match(/\d+/)?.[0]) ||
      Number(selection.travelerCount || selection.adults || 2) ||
      2
  );
  const cityOnly = safeDestination.split(',')[0].trim();
  const query = [hotel?.name, hotel?.address, safeDestination].filter(Boolean).join(' ');

  const bookingParams = new URLSearchParams({ ss: query, lang: 'en-us' });
  if (checkin && checkout) {
    bookingParams.set('checkin', checkin);
    bookingParams.set('checkout', checkout);
    bookingParams.set('group_adults', String(guests));
  }
  const bookingUrl = `https://www.booking.com/searchresults.html?${bookingParams.toString()}`;
  const trivagoUrl = `https://www.trivago.com/en-US/srl?search=${encodeURIComponent(query)}`;

  const citySlug =
    cityOnly.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hotels';
  const kayakUrl =
    checkin && checkout
      ? `https://www.kayak.com/hotels/${encodeURIComponent(citySlug)}/${checkin}/${checkout}/${guests}adults`
      : `https://www.kayak.com/hotels/${encodeURIComponent(citySlug)}`;

  const fallbackMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  const mapUrl = safeExternalUrl(hotel?.map_url, fallbackMapUrl);

  return { checkin, checkout, guests, bookingUrl, trivagoUrl, kayakUrl, mapUrl };
}
