/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Hotel,
  PlaneTakeoff,
  TicketCheck,
  X,
} from 'lucide-react';
import { getWeatherByPlace, getWeatherLabel } from '@/service/TravelApi';
import {
  DEFAULT_DOC_CHECKLIST,
  getRouteTelemetry,
  getTripBounds,
} from './tripCommandUtils';

export default function MyTripsDrawers({ activeTool, trip, onClose, onPatchTrip }) {
  const [alertsWeather, setAlertsWeather] = useState([]);

  const route = getRouteTelemetry(trip);
  const { start, days } = getTripBounds(trip);
  const destLabel = trip?.userSelection?.location?.label || 'Destination';

  useEffect(() => {
    setAlertsWeather([]);
    if (activeTool !== 'alerts' || !destLabel) return undefined;
    let mounted = true;
    (async () => {
      try {
        const res = await getWeatherByPlace(destLabel, 4);
        if (mounted) setAlertsWeather(Array.isArray(res) ? res : []);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      mounted = false;
    };
  }, [activeTool, destLabel]);

  useEffect(() => {
    if (!activeTool) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, onClose]);

  if (!activeTool || !trip) return null;

  const docs = Array.isArray(trip?.commandCenter?.documents)
    ? trip.commandCenter.documents
    : DEFAULT_DOC_CHECKLIST;

  const bookings = trip?.commandCenter?.bookings || {
    transportBooked: false,
    transportRef: '',
    stayBooked: false,
    stayRef: '',
  };

  const toggleDoc = (docId) => {
    const nextDocs = docs.map((d) => (d.id === docId ? { ...d, done: !d.done } : d));
    onPatchTrip(trip.id, {
      commandCenter: {
        ...(trip.commandCenter || {}),
        documents: nextDocs,
      },
    });
  };

  const updateBooking = (patch) => {
    onPatchTrip(trip.id, {
      commandCenter: {
        ...(trip.commandCenter || {}),
        bookings: {
          ...bookings,
          ...patch,
        },
      },
    });
  };

  const daysUntil = start
    ? Math.ceil((start.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const panelMeta = {
    bookings: {
      title: 'My Bookings',
      subtitle: `${route.originLabel} → ${route.destLabel} transport & stay readiness`,
      icon: TicketCheck,
    },
    documents: {
      title: 'Travel Documents',
      subtitle: 'Interactive pre-departure document readiness saved to your trip',
      icon: FileText,
    },
    alerts: {
      title: 'Trip Alerts',
      subtitle: `Live advisories, weather outlook & corridor notes for ${route.destLabel}`,
      icon: Bell,
    },
  }[activeTool];

  const Icon = panelMeta?.icon || Bell;

  return createPortal(
    <div
      className="ts-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={panelMeta?.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ts-drawer-panel">
        <div className="ts-drawer-head">
          <div className="ts-drawer-title-wrap">
            <span className="ts-drawer-icon">
              <Icon size={18} />
            </span>
            <div>
              <h3>{panelMeta?.title}</h3>
              <p>{panelMeta?.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="ts-drawer-close"
            onClick={onClose}
            aria-label="Close panel"
          >
            <X size={18} />
          </button>
        </div>

        <div className="ts-drawer-body">
          {activeTool === 'bookings' && (
            <div className="ts-drawer-stack">
              <div className="ts-drawer-card">
                <div className="ts-drawer-card-row">
                  <div className="ts-drawer-card-info">
                    <PlaneTakeoff size={18} />
                    <div>
                      <strong>Transport Leg ({route.originLabel} → {route.destLabel})</strong>
                      <span>
                        {route.distanceKm
                          ? `${route.distanceKm.toLocaleString()} km · ${route.durationLabel}`
                          : 'Inspect flights, rail, or highway corridors'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`ts-toggle-pill ${bookings.transportBooked ? 'is-on' : ''}`}
                    onClick={() => updateBooking({ transportBooked: !bookings.transportBooked })}
                  >
                    {bookings.transportBooked ? 'Booked ✓' : 'Mark booked'}
                  </button>
                </div>
                <label className="ts-drawer-field">
                  Booking PNR / confirmation reference
                  <input
                    type="text"
                    placeholder="e.g. AI-408 / IRCTC-9412"
                    value={bookings.transportRef || ''}
                    onChange={(e) => updateBooking({ transportRef: e.target.value })}
                  />
                </label>
                <Link to={`/view-trip/${trip.id}#trip-transport`} className="ts-drawer-link">
                  Compare transport fares in itinerary <ExternalLink size={14} />
                </Link>
              </div>

              <div className="ts-drawer-card">
                <div className="ts-drawer-card-row">
                  <div className="ts-drawer-card-info">
                    <Hotel size={18} />
                    <div>
                      <strong>Accommodation ({days} Days)</strong>
                      <span>
                        {(trip?.tripData?.hotels || []).length} curated stays saved in your trip plan
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`ts-toggle-pill ${bookings.stayBooked ? 'is-on' : ''}`}
                    onClick={() => updateBooking({ stayBooked: !bookings.stayBooked })}
                  >
                    {bookings.stayBooked ? 'Booked ✓' : 'Mark booked'}
                  </button>
                </div>
                <label className="ts-drawer-field">
                  Hotel voucher / property name
                  <input
                    type="text"
                    placeholder="e.g. Heritage Haveli · Ref #8821"
                    value={bookings.stayRef || ''}
                    onChange={(e) => updateBooking({ stayRef: e.target.value })}
                  />
                </label>
                <Link to={`/view-trip/${trip.id}#trip-stays`} className="ts-drawer-link">
                  Open saved hotels &amp; live comparison <ExternalLink size={14} />
                </Link>
              </div>
            </div>
          )}

          {activeTool === 'documents' && (
            <div className="ts-drawer-stack">
              <div className="ts-doc-progress">
                <span>
                  {docs.filter((d) => d.done).length} of {docs.length} items ready
                </span>
                <div className="ts-doc-bar">
                  <div
                    className="ts-doc-bar-fill"
                    style={{
                      width: `${Math.round((docs.filter((d) => d.done).length / docs.length) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {docs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`ts-doc-row ${item.done ? 'is-done' : ''}`}
                  onClick={() => toggleDoc(item.id)}
                >
                  {item.done ? (
                    <CheckCircle2 size={18} className="ts-doc-check" />
                  ) : (
                    <Circle size={18} className="ts-doc-uncheck" />
                  )}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}

          {activeTool === 'alerts' && (
            <div className="ts-drawer-stack">
              <div className="ts-alert-card">
                <AlertTriangle size={17} />
                <div>
                  <strong>Departure Timing</strong>
                  <p>
                    {daysUntil == null
                      ? 'No start date assigned yet — add dates to enable departure reminders.'
                      : daysUntil > 0
                        ? `Departs in ${daysUntil} day${daysUntil === 1 ? '' : 's'} for ${route.destLabel}.`
                        : daysUntil === 0
                          ? `Departure is today — keep digital tickets and ID ready.`
                          : `Trip dates have already passed and are archived in Completed.`}
                  </p>
                </div>
              </div>

              <div className="ts-alert-card is-info">
                <PlaneTakeoff size={17} />
                <div>
                  <strong>Corridor Intelligence</strong>
                  <p>{route.feasibility?.summary || 'Check transport schedules before departure.'}</p>
                  {route.feasibility?.reason && <p>{route.feasibility.reason}</p>}
                </div>
              </div>

              {alertsWeather.length > 0 && (
                <div className="ts-alert-card is-info">
                  <Bell size={17} />
                  <div>
                    <strong>Upcoming Weather Snapshot ({route.destLabel})</strong>
                    <div className="ts-alert-weather-list">
                      {alertsWeather.slice(0, 3).map((d) => (
                        <span key={d.date}>
                          {d.date}: {getWeatherLabel(d.code)} ({d.min}°–{d.max}°C
                          {d.rain > 25 ? `, ${d.rain}% rain` : ''})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
