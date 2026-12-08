import { assessCorridorFeasibility, haversineDistanceKm } from '@/service/CorridorFeasibility';

export const PROGRESS_STAGES = [
  { id: 'plan', label: 'Plan', description: 'Itinerary & route mapped' },
  { id: 'book', label: 'Book', description: 'Transport & stay reserved' },
  { id: 'prepare', label: 'Prepare', description: 'Documents & packing ready' },
  { id: 'travel', label: 'Travel', description: 'Journey underway' },
  { id: 'complete', label: 'Complete', description: 'Trip memories archived' },
];

export const DEFAULT_DOC_CHECKLIST = [
  { id: 'gov_id', label: 'Government ID / Passport', done: true },
  { id: 'tickets', label: 'Transport / Flight Tickets', done: false },
  { id: 'stay_voucher', label: 'Hotel Confirmation Voucher', done: false },
  { id: 'insurance_med', label: 'Travel Insurance & Emergency Contacts', done: false },
  { id: 'offline_map', label: 'Offline Route & Maps Saved', done: true },
];

export function parseTripDate(dateStr) {
  if (!dateStr) return null;
  const parsed = new Date(`${String(dateStr).slice(0, 10)}T09:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getTripBounds(trip) {
  const selection = trip?.userSelection || {};
  const days = Math.max(1, Number(selection.noOfDays) || trip?.tripData?.itinerary?.length || 1);
  const start = parseTripDate(selection.startDate);
  if (!start) {
    return { start: null, end: null, days };
  }
  const end = new Date(start);
  end.setDate(start.getDate() + days - 1);
  end.setHours(23, 59, 59, 999);
  return { start, end, days };
}

/**
 * Classifies a saved TripStore trip using real dates & itinerary presence:
 *   - 'draft': missing startDate or incomplete plan
 *   - 'ongoing': today falls between startDate and endDate
 *   - 'completed': endDate is in the past
 *   - 'upcoming': startDate is today or in the future
 */
export function getTripStatus(trip, now = new Date()) {
  const { start, end } = getTripBounds(trip);
  const hasItinerary = Array.isArray(trip?.tripData?.itinerary) && trip.tripData.itinerary.length > 0;
  if (!start || !hasItinerary) return 'draft';

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();

  if (todayMidnight >= startDay && todayMidnight <= endDay) return 'ongoing';
  if (todayMidnight > endDay) return 'completed';
  return 'upcoming';
}

export function formatTripDateRange(trip) {
  const { start, end, days } = getTripBounds(trip);
  if (!start) return `Save for later · ${days} ${days === 1 ? 'Day' : 'Days'}`;
  const fmt = (d) =>
    d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  if (days <= 1 || !end) return fmt(start);
  return `${fmt(start)} – ${fmt(end)}`;
}

export function getCountdownParts(targetDate, now = new Date()) {
  if (!targetDate) return null;
  const diff = Math.max(0, targetDate.getTime() - now.getTime());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    totalMs: diff,
  };
}

/**
 * Computes the active step (0..4) for Plan -> Book -> Prepare -> Travel -> Complete
 * from real saved trip state, bookings, docs, and dates.
 */
export function computeProgressStage(trip, now = new Date()) {
  const manualStage = trip?.commandCenter?.stageOverride;
  if (typeof manualStage === 'number' && manualStage >= 0 && manualStage <= 4) {
    return manualStage;
  }

  const status = getTripStatus(trip, now);
  if (status === 'completed') return 4;
  if (status === 'ongoing') return 3;

  const docs = trip?.commandCenter?.documents;
  const allDocsReady = Array.isArray(docs) && docs.filter((d) => d.done).length >= 3;
  const hasManualBookings =
    Boolean(trip?.commandCenter?.bookings?.transportBooked) ||
    Boolean(trip?.commandCenter?.bookings?.stayBooked);

  const hasItinerary = Array.isArray(trip?.tripData?.itinerary) && trip.tripData.itinerary.length > 0;
  const hasHotels = Array.isArray(trip?.tripData?.hotels) && trip.tripData.hotels.length > 0;

  if (allDocsReady && hasManualBookings) return 2;
  if (hasManualBookings || (hasItinerary && hasHotels && status === 'upcoming')) return 1;
  return 0;
}

export function getRouteTelemetry(trip) {
  const origin = trip?.userSelection?.origin || null;
  const destination = trip?.userSelection?.location || null;
  const distanceKm = haversineDistanceKm(origin, destination);
  const feasibility = assessCorridorFeasibility(origin, destination);

  let durationLabel = '—';
  if (distanceKm != null) {
    if (feasibility?.flightOnly || distanceKm > 750) {
      const mins = Math.round((distanceKm / 810 + 1.1) * 60);
      durationLabel = `~${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m flight`;
    } else {
      const mins = Math.round((distanceKm / 64) * 60);
      durationLabel = `~${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m transit`;
    }
  }

  return {
    originLabel: origin?.city || origin?.label?.split(',')[0] || 'Origin',
    originFull: origin?.label || 'Starting point not set',
    destLabel: destination?.city || destination?.label?.split(',')[0] || 'Destination',
    destFull: destination?.label || 'Destination not set',
    originCoords: origin?.location || null,
    destCoords: destination?.location || null,
    distanceKm,
    durationLabel,
    feasibility,
  };
}
