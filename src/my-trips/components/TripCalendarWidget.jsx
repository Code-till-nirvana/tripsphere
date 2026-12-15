/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { getTripBounds } from './tripCommandUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function TripCalendarWidget({ trips = [], featuredTrip }) {
  const initialStart = getTripBounds(featuredTrip).start || new Date();
  const [viewMonth, setViewMonth] = useState(
    () => new Date(initialStart.getFullYear(), initialStart.getMonth(), 1),
  );
  const [selectedKey, setSelectedKey] = useState(() => dateKey(initialStart));

  // Sync month & active day when switching featured trip
  useEffect(() => {
    const start = getTripBounds(featuredTrip).start;
    if (start) {
      setViewMonth(new Date(start.getFullYear(), start.getMonth(), 1));
      setSelectedKey(dateKey(start));
    }
  }, [featuredTrip?.id]);

  // Index all trip travel days cleanly by YYYY-MM-DD
  const scheduledMap = useMemo(() => {
    const map = new Map();
    trips.forEach((trip) => {
      const { start, days } = getTripBounds(trip);
      if (!start) return;
      const city = trip?.userSelection?.location?.city || trip?.userSelection?.location?.label?.split(',')[0] || 'Trip';
      for (let i = 0; i < days; i += 1) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const key = dateKey(d);
        const entry = {
          trip,
          city,
          dayNumber: i + 1,
          totalDays: days,
          isFeatured: trip.id === featuredTrip?.id,
          dayPlan: trip?.tripData?.itinerary?.[i] || null,
        };
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(entry);
      }
    });
    return map;
  }, [trips, featuredTrip?.id]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = viewMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const cells = [];
  for (let i = 0; i < firstDayOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(year, month, day));
  }

  const selectedEvents = scheduledMap.get(selectedKey) || [];

  return (
    <section className="ts-cmd-panel" aria-label="Monthly trip schedule">
      <div className="ts-cmd-panel-head">
        <div className="ts-cmd-panel-title">
          <CalendarDays size={17} aria-hidden="true" />
          <h3>Trip Calendar</h3>
        </div>
        <div className="ts-cal-nav">
          <button
            type="button"
            className="ts-cal-nav-btn"
            onClick={() => setViewMonth(new Date(year, month - 1, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft size={15} />
          </button>
          <span>{monthLabel}</span>
          <button
            type="button"
            className="ts-cal-nav-btn"
            onClick={() => setViewMonth(new Date(year, month + 1, 1))}
            aria-label="Next month"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="ts-cal-grid">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="ts-cal-weekday">
            {wd}
          </div>
        ))}
        {cells.map((cellDate, i) => {
          if (!cellDate) {
            return <div key={`empty-${i}`} className="ts-cal-cell is-empty" aria-hidden="true" />;
          }
          const key = dateKey(cellDate);
          const items = scheduledMap.get(key) || [];
          const hasFeatured = items.some((x) => x.isFeatured);
          const hasTrip = items.length > 0;
          const isSelected = key === selectedKey;

          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedKey(key)}
              className={`ts-cal-cell ${hasTrip ? 'has-trip' : ''} ${
                hasFeatured ? 'is-featured-day' : ''
              } ${isSelected ? 'is-selected' : ''}`}
              aria-label={`${cellDate.toDateString()}${hasTrip ? `, ${items[0].city} Day ${items[0].dayNumber}` : ''}`}
            >
              <span className="tabular-nums">{cellDate.getDate()}</span>
              {hasTrip && <span className="ts-cal-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className="ts-cal-detail">
        <div className="ts-cal-detail-date">
          {new Date(`${selectedKey}T12:00:00`).toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </div>
        {selectedEvents.length ? (
          <div className="ts-cal-event-list">
            {selectedEvents.map((ev) => (
              <Link
                key={`${ev.trip.id}-${ev.dayNumber}`}
                to={`/view-trip/${ev.trip.id}#trip-itinerary`}
                className="ts-cal-event-card"
              >
                <div>
                  <strong>
                    {ev.city} · Day {ev.dayNumber}/{ev.totalDays}
                  </strong>
                  <span>
                    <MapPin size={12} aria-hidden="true" />
                    {ev.dayPlan?.theme || ev.dayPlan?.plan?.[0]?.placeName || 'View scheduled activities'}
                  </span>
                </div>
                <span className="ts-cal-open-link">Open →</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="ts-cal-empty-note">
            No scheduled trip leg on this date. Click a highlighted teal day to inspect daily stops.
          </p>
        )}
      </div>
    </section>
  );
}
