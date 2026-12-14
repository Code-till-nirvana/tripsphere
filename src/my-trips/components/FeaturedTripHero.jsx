/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  PlaneTakeoff,
  TicketCheck,
  Users,
} from 'lucide-react';
import { getDestinationImage } from '@/service/ImageService';
import { getWeatherByPlace, getWeatherLabel } from '@/service/TravelApi';
import {
  PROGRESS_STAGES,
  computeProgressStage,
  formatTripDateRange,
  getCountdownParts,
  getRouteTelemetry,
  getTripBounds,
  getTripStatus,
} from './tripCommandUtils';

const CITY_CURATED_FALLBACKS = [
  [/tokyo|japan/i, 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&q=80'],
  [/kyoto/i, 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80'],
  [/paris|france/i, 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80'],
  [/jaipur/i, 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1200&q=80'],
  [/delhi/i, 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=80'],
  [/dubai/i, 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80'],
  [/london/i, 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1200&q=80'],
  [/rome|italy/i, 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80'],
  [/switzerland|zermatt|zurich/i, 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1200&q=80'],
  [/bali|indonesia/i, 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80'],
  [/goa/i, 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80'],
  [/russia|moscow/i, 'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=1200&q=80'],
];

function fallbackImageFor(label = '') {
  const hit = CITY_CURATED_FALLBACKS.find(([rx]) => rx.test(label));
  return hit ? hit[1] : '/trip-fallback.svg';
}

export default function FeaturedTripHero({
  trip,
  totalTrips,
  currentIndex,
  onPrev,
  onNext,
  onUpdateStage,
  onOpenTool,
}) {
  const destinationLabel = trip?.userSelection?.location?.label || 'Saved Destination';
  const [photo, setPhoto] = useState(() => fallbackImageFor(destinationLabel));
  const [weather, setWeather] = useState(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const presetHit = CITY_CURATED_FALLBACKS.find(([rx]) => rx.test(destinationLabel));
    if (presetHit) {
      setPhoto(presetHit[1]);
      return undefined;
    }
    setPhoto('/trip-fallback.svg');
    let active = true;
    (async () => {
      const img = await getDestinationImage(destinationLabel);
      if (active && img) setPhoto(img);
    })();
    return () => {
      active = false;
    };
  }, [destinationLabel]);

  useEffect(() => {
    let active = true;
    setWeather(null);
    (async () => {
      try {
        const res = await getWeatherByPlace(destinationLabel, 2);
        const day0 = Array.isArray(res) ? res[0] : res?.days?.[0];
        if (active && day0) {
          setWeather(day0);
        }
      } catch {
        /* Weather service optional */
      }
    })();
    return () => {
      active = false;
    };
  }, [destinationLabel]);

  const status = getTripStatus(trip, now);

  useEffect(() => {
    if (status !== 'upcoming') return undefined;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [status]);

  if (!trip) return null;

  const { start, days } = getTripBounds(trip);
  const route = getRouteTelemetry(trip);
  const countdown = start && status === 'upcoming' ? getCountdownParts(start, now) : null;
  const activeStage = computeProgressStage(trip, now);
  const travelers = trip?.userSelection?.traveler || 'Travelers';
  const stayCount = Array.isArray(trip?.tripData?.hotels) ? trip.tripData.hotels.length : 0;
  const activityCount = (trip?.tripData?.itinerary || []).reduce(
    (sum, day) => sum + (Array.isArray(day?.plan) ? day.plan.length : 0),
    0,
  );
  const transportBooked = Boolean(trip?.commandCenter?.bookings?.transportBooked);
  const stayBooked = Boolean(trip?.commandCenter?.bookings?.stayBooked);

  const statusLabel = {
    upcoming: 'Upcoming Trip',
    ongoing: 'In Progress',
    completed: 'Completed',
    draft: 'Draft Plan',
  }[status];

  return (
    <section className="ts-cmd-hero" aria-label="Featured saved trip overview">
      {/* Background destination photograph bleeding from left to right */}
      <div className="ts-cmd-hero-media">
        <img
          src={photo}
          alt={route.destLabel}
          onError={() => setPhoto('/trip-fallback.svg')}
        />
        <div className="ts-cmd-hero-scrim" />
      </div>

      {/* Prev/Next Navigation when multiple trips exist */}
      {totalTrips > 1 && (
        <div className="ts-cmd-hero-nav">
          <button
            type="button"
            className="ts-cmd-nav-btn"
            onClick={onPrev}
            aria-label="Previous trip"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="tabular-nums">
            {currentIndex + 1} / {totalTrips}
          </span>
          <button
            type="button"
            className="ts-cmd-nav-btn"
            onClick={onNext}
            aria-label="Next trip"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      <div className="ts-cmd-hero-grid">
        {/* Left/Center Main Identity & Countdown + Progress Flow */}
        <div className="ts-cmd-hero-main">
          <div className="ts-cmd-status-row">
            <span className={`ts-cmd-status-pill is-${status}`}>
              <PlaneTakeoff size={13} aria-hidden="true" />
              {statusLabel}
            </span>
            <span className="ts-cmd-travelers-pill">
              <Users size={13} aria-hidden="true" />
              {travelers}
            </span>
          </div>

          <h2 className="ts-cmd-route-heading">
            {trip?.userSelection?.origin ? (
              <>
                {route.originLabel} <span className="ts-cmd-arrow">→</span> {route.destLabel}
              </>
            ) : (
              route.destLabel
            )}
          </h2>

          <p className="ts-cmd-dates-line">
            <CalendarDays size={15} aria-hidden="true" />
            <span>{formatTripDateRange(trip)}</span>
            <span aria-hidden="true">·</span>
            <span>{days} {days === 1 ? 'Day' : 'Days'}</span>
          </p>

          {/* Live Countdown Timer (or status summary) */}
          {countdown ? (
            <div className="ts-cmd-countdown" role="timer" aria-label="Time until departure">
              <div className="ts-cmd-count-box">
                <strong className="tabular-nums">{countdown.days}</strong>
                <span>Days</span>
              </div>
              <div className="ts-cmd-count-box">
                <strong className="tabular-nums">{countdown.hours}</strong>
                <span>Hours</span>
              </div>
              <div className="ts-cmd-count-box">
                <strong className="tabular-nums">{countdown.minutes}</strong>
                <span>Minutes</span>
              </div>
              <div className="ts-cmd-count-box">
                <strong className="tabular-nums">{countdown.seconds}</strong>
                <span>Seconds</span>
              </div>
            </div>
          ) : (
            <div className="ts-cmd-countdown-alt">
              <Compass size={16} aria-hidden="true" />
              <span>
                {status === 'ongoing'
                  ? 'Journey active now — inspect today’s itinerary stops and live weather.'
                  : status === 'completed'
                    ? 'Journey archived — reopen highlights, stays, and saved travel notes anytime.'
                    : 'Set travel dates in planner to activate live departure countdown.'}
              </span>
            </div>
          )}

          {/* B. Interactive Trip Progress Tracker: Plan -> Book -> Prepare -> Travel -> Complete */}
          <div className="ts-cmd-stepper" aria-label="Trip progress stages">
            {PROGRESS_STAGES.map((stage, idx) => {
              const completed = idx < activeStage;
              const current = idx === activeStage;
              return (
                <button
                  key={stage.id}
                  type="button"
                  className={`ts-cmd-step ${completed ? 'is-done' : ''} ${
                    current ? 'is-current' : ''
                  }`}
                  onClick={() => onUpdateStage(trip.id, idx)}
                  title={`${stage.label}: ${stage.description}`}
                >
                  <span className="ts-cmd-step-node">
                    {completed ? <Check size={12} strokeWidth={2.6} /> : idx + 1}
                  </span>
                  <span className="ts-cmd-step-label">{stage.label}</span>
                  {idx < PROGRESS_STAGES.length - 1 && (
                    <span className={`ts-cmd-step-line ${completed ? 'is-done' : ''}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Utility Panel: Weather + Trip Overview + View Itinerary CTA */}
        <aside className="ts-cmd-hero-side">
          <div className="ts-cmd-weather-box">
            <div className="ts-cmd-weather-left">
              <CloudSun size={24} className="ts-cmd-weather-icon" aria-hidden="true" />
              <div>
                <strong className="tabular-nums">
                  {weather?.max != null ? `${weather.max}° C` : '—° C'}
                </strong>
                <span>{route.destLabel}</span>
              </div>
            </div>
            <div className="ts-cmd-weather-right">
              <span>{weather?.code != null ? getWeatherLabel(weather.code) : 'Live forecast'}</span>
              <small className="tabular-nums">
                {weather?.max != null && weather?.min != null
                  ? `H: ${weather.max}° · L: ${weather.min}°`
                  : 'Checking outlook'}
              </small>
            </div>
          </div>

          <div className="ts-cmd-overview-box">
            <h3>Trip Overview</h3>
            <button
              type="button"
              className="ts-cmd-overview-row"
              onClick={() => onOpenTool('bookings')}
            >
              <span>Travel Corridor</span>
              <span className={`ts-cmd-mini-badge ${transportBooked ? 'is-ok' : ''}`}>
                {transportBooked ? 'Booked ✓' : route.distanceKm ? `${route.distanceKm} km` : 'Planned'}
              </span>
            </button>
            <button
              type="button"
              className="ts-cmd-overview-row"
              onClick={() => onOpenTool('bookings')}
            >
              <span>Stay Options</span>
              <span className={`ts-cmd-mini-badge ${stayBooked ? 'is-ok' : ''}`}>
                {stayBooked ? 'Booked ✓' : `${stayCount} Listed`}
              </span>
            </button>
            <Link className="ts-cmd-overview-row" to={`/view-trip/${trip.id}#trip-itinerary`}>
              <span>Planned Stops</span>
              <span className="ts-cmd-mini-badge is-ok">
                <TicketCheck size={12} /> {activityCount} Stops
              </span>
            </Link>
          </div>

          <Link to={`/view-trip/${trip.id}`} className="ts-cmd-primary-cta">
            View Itinerary <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </section>
  );
}
