/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Lock, MapPin, Navigation, Route, Unlock } from 'lucide-react';
import { optimizeDayPlan, estimateDayDistance, parseCoords } from '@/service/TripPlanning';
import { updateTrip } from '@/service/TripStore';
import { setupMapScrollGuard } from '@/service/LeafletInteractionLock';
import { toast } from 'sonner';

function loadLeaflet() {
  return new Promise((resolve, reject) => {
    if (window.L) return resolve(window.L);
    if (!document.querySelector('link[data-tripsphere-leaflet]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.dataset.tripsphereLeaflet = 'true';
      document.head.appendChild(link);
    }
    const existing = document.querySelector('script[data-tripsphere-leaflet]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L), { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.dataset.tripsphereLeaflet = 'true';
    script.onload = () => resolve(window.L);
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function multiStopDirectionsUrl(points) {
  if (!points.length) return 'https://www.google.com/maps';
  if (points.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${points[0].coords.lat},${points[0].coords.lng}`;
  }
  const origin = `${points[0].coords.lat},${points[0].coords.lng}`;
  const destination = `${points.at(-1).coords.lat},${points.at(-1).coords.lng}`;
  const waypoints = points.slice(1, -1).map((p) => `${p.coords.lat},${p.coords.lng}`).join('|');
  const params = new URLSearchParams({ api: '1', origin, destination, travelmode: 'driving' });
  if (waypoints) params.set('waypoints', waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function MapView({ trip, onTripChange }) {
  const itinerary = trip?.tripData?.itinerary || [];
  const [dayIndex, setDayIndex] = useState(0);
  const [routeMetrics, setRouteMetrics] = useState(null);
  const [mapUnlocked, setMapUnlocked] = useState(false);
  const mapEl = useRef(null);
  const mapWrapRef = useRef(null);
  const mapGuardRef = useRef(null);
  const day = itinerary[dayIndex] || itinerary[0];
  const places = useMemo(() => day?.plan || [], [day]);
  const mapped = useMemo(() => places.map((p) => ({ ...p, coords: parseCoords(p.geo_coordinates) })), [places]);
  const points = useMemo(
    () => mapped.filter((p) => Number.isFinite(p.coords?.lat) && Number.isFinite(p.coords?.lng)),
    [mapped]
  );
  const hasCoordinates = points.length > 0;
  const fallbackDistance = estimateDayDistance(places);

  useEffect(() => {
    if (!points.length || !mapEl.current) {
      setRouteMetrics(null);
      return undefined;
    }
    let active = true;
    let map;
    const coordKey = points.map((p) => `${p.coords.lng},${p.coords.lat}`).join(';');

    loadLeaflet()
      .then(async (L) => {
        if (!active || !mapEl.current) return;
        map = L.map(mapEl.current, {
          scrollWheelZoom: false,
          dragging: false,
          touchZoom: false,
          doubleClickZoom: false,
          zoomControl: true,
          attributionControl: true,
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18,
          attribution: '© OpenStreetMap contributors',
        }).addTo(map);

        let routeDrawn = false;
        if (points.length >= 2) {
          try {
            const res = await fetch(
              `https://router.project-osrm.org/route/v1/driving/${coordKey}?overview=full&geometries=geojson`,
              { signal: AbortSignal.timeout(6000) }
            );
            if (res.ok) {
              const data = await res.json();
              const route = data?.routes?.[0];
              if (active && route?.geometry?.coordinates?.length >= 2) {
                L.geoJSON(
                  { type: 'LineString', coordinates: route.geometry.coordinates },
                  { style: { color: '#078570', weight: 4.5, opacity: 0.9 } }
                ).addTo(map);
                routeDrawn = true;
                setRouteMetrics({
                  distanceKm: Number(route.distance) / 1000,
                  durationMin: Math.round(Number(route.duration) / 60),
                });
              }
            }
          } catch {
            /* Fall back to straight dashed connector */
          }
        }

        if (!active) return;
        if (!routeDrawn && points.length >= 2) {
          L.polyline(
            points.map((p) => [p.coords.lat, p.coords.lng]),
            { color: '#078570', weight: 3.5, dashArray: '6 8', opacity: 0.85 }
          ).addTo(map);
          setRouteMetrics(null);
        } else if (points.length < 2) {
          setRouteMetrics(null);
        }

        const latLngs = [];
        points.forEach((p, idx) => {
          const ll = [p.coords.lat, p.coords.lng];
          latLngs.push(ll);
          const icon = L.divIcon({
            className: 'itinerary-pin-wrap',
            html: `<div class="itinerary-pin">${idx + 1}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          });
          L.marker(ll, { icon })
            .addTo(map)
            .bindPopup(`<b>#${idx + 1} · ${escapeHtml(p.place)}</b><br/><small>${escapeHtml(p.time || 'Planned stop')}${p.category ? ` · ${escapeHtml(p.category)}` : ''}</small>`);
        });

        if (latLngs.length === 1) {
          map.setView(latLngs[0], 14);
        } else if (latLngs.length > 1) {
          map.fitBounds(L.latLngBounds(latLngs), { padding: [38, 38] });
        }
        mapGuardRef.current = mapWrapRef.current
          ? setupMapScrollGuard(L, map, mapWrapRef.current, {
              onLockChange: (unlocked) => {
                if (active) setMapUnlocked(unlocked);
              },
            })
          : null;
        window.setTimeout(() => map?.invalidateSize(), 50);
      })
      .catch(() => {
        if (active) setRouteMetrics(null);
      });

    return () => {
      active = false;
      mapGuardRef.current?.cleanup?.();
      mapGuardRef.current = null;
      map?.remove();
    };
  }, [points]);

  if (!itinerary.length) return null;

  const optimize = () => {
    if (places.length < 2) {
      toast('Add at least two stops before optimizing this route.');
      return;
    }
    if (places.filter((place) => place.geo_coordinates).length < 2) {
      toast('This itinerary needs coordinates for at least two stops to calculate a route.');
      return;
    }
    const next = optimizeDayPlan(places);
    const nextItinerary = itinerary.map((d, i) => (i === dayIndex ? { ...d, plan: next } : d));
    const saved = updateTrip(trip.id, { tripData: { ...trip.tripData, itinerary: nextItinerary } });
    if (saved) {
      onTripChange?.(saved);
      toast('Route order optimized and saved.');
    } else {
      toast('This trip could not be saved. Reload it from My Trips and try again.');
    }
  };

  const displayDistance = routeMetrics?.distanceKm ?? fallbackDistance;
  const directionsUrl = points.length
    ? multiStopDirectionsUrl(points)
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trip?.userSelection?.location?.label || '')}`;

  return (
    <section className="section-block">
      <div className="section-title">
        <div>
          <div className="section-kicker"><Route size={14} /> ROUTE VIEW</div>
          <h2>Stops on the map</h2>
          <span>
            {hasCoordinates
              ? 'Interactive day route with numbered stops and driving path. Click any pin or stop for details.'
              : 'Map directions open for each stop; this trip does not include coordinates for a route preview.'}
          </span>
        </div>
        <a className="small-btn" href={directionsUrl} target="_blank" rel="noreferrer">
          <Navigation size={13} /> Open day route in Maps
        </a>
      </div>

      <div className="itinerary-map-toolbar">
        <div className="day-tabs">
          {itinerary.map((d, i) => (
            <button key={i} className={i === dayIndex ? 'active' : ''} onClick={() => setDayIndex(i)}>
              {d.day || `Day ${i + 1}`}
            </button>
          ))}
        </div>
        <div className="map-toolbar-actions">
          <div className="map-summary">
            <MapPin size={14} /> {mapped.length} stops
            {displayDistance ? ` · ~${displayDistance.toFixed(1)} km` : ''}
            {routeMetrics?.durationMin ? ` · ~${routeMetrics.durationMin} min drive` : ''}
          </div>
          <button className="small-btn" onClick={optimize}>
            <Route size={13} /> Optimize this day
          </button>
        </div>
      </div>

      {mapped.length ? (
        <div className="map-panel">
          {hasCoordinates && (
            <div ref={mapWrapRef} className="itinerary-leaflet-wrap ts-map-guard-wrap">
              <div ref={mapEl} className="itinerary-leaflet-map" role="img" aria-label={`Interactive route map for ${mapped.length} stops`} />
              {!mapUnlocked ? (
                <button
                  type="button"
                  className="ts-map-lock-shield"
                  onClick={() => mapGuardRef.current?.unlock?.()}
                  aria-label="Unlock day route map to zoom and pan"
                >
                  <span className="ts-map-lock-badge">
                    <Unlock size={12} aria-hidden="true" /> Click map to zoom &amp; drag
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  className="ts-map-unlock-bar"
                  onClick={() => mapGuardRef.current?.lock?.()}
                >
                  <Lock size={12} aria-hidden="true" /> Lock map · Return to page scroll
                </button>
              )}
            </div>
          )}
          <div className="map-stop-list">
            {mapped.map((p, i) => (
              <a
                className="map-stop"
                key={i}
                href={p.map_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.place || '')}`}
                target="_blank"
                rel="noreferrer"
              >
                <span>{i + 1}</span>
                <div>
                  <b>{p.place}</b>
                  <small>{p.time || 'Planned stop'} {p.category ? `• ${p.category}` : ''}</small>
                </div>
                <ExternalLink size={13} />
              </a>
            ))}
          </div>
        </div>
      ) : (
        <div className="map-empty-state">There are no itinerary stops to map for this day yet.</div>
      )}
    </section>
  );
}
