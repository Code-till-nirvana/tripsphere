/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Lock, Map, Navigation, Unlock } from 'lucide-react';
import { loadLeaflet } from '@/service/LeafletLoader';
import { setupMapScrollGuard } from '@/service/LeafletInteractionLock';
import { getRouteTelemetry } from './tripCommandUtils';

const parseCoord = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : NaN);

const popupTextNode = (prefix, text) => {
  const span = document.createElement('span');
  span.textContent = `${prefix}${text}`;
  return span;
};

export default function TripRouteMapCard({ trip }) {
  const mapHostRef = useRef(null);
  const mapWrapRef = useRef(null);
  const mapGuardRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapUnlocked, setMapUnlocked] = useState(false);

  const route = getRouteTelemetry(trip);
  const originLat = parseCoord(route.originCoords?.lat);
  const originLng = parseCoord(route.originCoords?.lng);
  const destLat = parseCoord(route.destCoords?.lat);
  const destLng = parseCoord(route.destCoords?.lng);
  const hasOrigin = Number.isFinite(originLat) && Number.isFinite(originLng);
  const hasDest = Number.isFinite(destLat) && Number.isFinite(destLng);

  useEffect(() => {
    let cancelled = false;
    setMapReady(false);

    if (!mapHostRef.current || (!hasDest && !hasOrigin)) return undefined;

    loadLeaflet()
      .then((L) => {
        if (cancelled || !mapHostRef.current) return;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }

        const center = hasDest ? [destLat, destLng] : [originLat, originLng];
        const map = L.map(mapHostRef.current, {
          center,
          zoom: 5,
          zoomControl: true,
          attributionControl: false,
          scrollWheelZoom: false,
          dragging: false,
          touchZoom: false,
          doubleClickZoom: false,
        });
        mapInstanceRef.current = map;

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18,
        }).addTo(map);

        const points = [];
        if (hasOrigin) {
          points.push([originLat, originLng]);
          L.circleMarker([originLat, originLng], {
            radius: 7,
            color: '#2dd4bf',
            weight: 2,
            fillColor: '#0c2c26',
            fillOpacity: 1,
          })
            .bindPopup(popupTextNode('Departure: ', route.originLabel))
            .addTo(map);
        }
        if (hasDest) {
          points.push([destLat, destLng]);
          L.circleMarker([destLat, destLng], {
            radius: 8,
            color: '#38bdf8',
            weight: 2,
            fillColor: '#0a2538',
            fillOpacity: 1,
          })
            .bindPopup(popupTextNode('Destination: ', route.destLabel))
            .addTo(map);
        }

        if (hasOrigin && hasDest) {
          // Curved intermediate point for crisp geodesic arc visualization
          const midLat = (originLat + destLat) / 2 + Math.abs(originLng - destLng) * 0.08;
          const midLng = (originLng + destLng) / 2;
          L.polyline(
            [
              [originLat, originLng],
              [midLat, midLng],
              [destLat, destLng],
            ],
            {
              color: '#2dd4bf',
              weight: 3,
              opacity: 0.9,
              dashArray: '6 6',
            },
          ).addTo(map);

          map.fitBounds(points, { padding: [36, 36], maxZoom: 7 });
        } else {
          map.setView(center, 9);
        }

        mapGuardRef.current = mapWrapRef.current
          ? setupMapScrollGuard(L, map, mapWrapRef.current, {
              onLockChange: (unlocked) => {
                if (!cancelled) setMapUnlocked(unlocked);
              },
            })
          : null;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) setMapReady(false);
      });

    return () => {
      cancelled = true;
      mapGuardRef.current?.cleanup?.();
      mapGuardRef.current = null;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [trip?.id, originLat, originLng, destLat, destLng, hasOrigin, hasDest, route.originLabel, route.destLabel]);

  return (
    <section className="ts-cmd-panel" aria-label="Interactive route corridor map">
      <div className="ts-cmd-panel-head">
        <div className="ts-cmd-panel-title">
          <Map size={17} aria-hidden="true" />
          <h3>Interactive Route Map</h3>
        </div>
        {trip?.id && (
          <Link to={`/view-trip/${trip.id}#trip-route`} className="ts-cmd-inline-link">
            Full route view →
          </Link>
        )}
      </div>

      <div ref={mapWrapRef} className="ts-route-map-canvas-wrap ts-map-guard-wrap">
        <div ref={mapHostRef} className="ts-route-map-canvas" />
        {mapReady &&
          (!mapUnlocked ? (
            <button
              type="button"
              className="ts-map-lock-shield"
              onClick={() => mapGuardRef.current?.unlock?.()}
              aria-label="Unlock route corridor map to zoom and drag"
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
          ))}
        {!mapReady && (
          <div className="ts-route-map-fallback">
            <Compass size={26} />
            <span>
              {hasOrigin || hasDest
                ? `${route.originLabel} → ${route.destLabel}`
                : 'Coordinates unavailable for this saved trip'}
            </span>
          </div>
        )}
      </div>

      <div className="ts-route-map-telemetry">
        <div className="ts-route-stat">
          <span>Route Corridor</span>
          <strong>
            {route.originLabel} → {route.destLabel}
          </strong>
        </div>
        <div className="ts-route-stat">
          <span>Distance</span>
          <strong className="tabular-nums">
            {route.distanceKm != null ? `${route.distanceKm.toLocaleString()} km` : '—'}
          </strong>
        </div>
        <div className="ts-route-stat">
          <span>Est. Duration</span>
          <strong className="tabular-nums">{route.durationLabel}</strong>
        </div>
      </div>

      {route.feasibility?.summary && (
        <div className="ts-route-feasibility-note">
          <Navigation size={14} aria-hidden="true" />
          <span>{route.feasibility.summary}</span>
        </div>
      )}
    </section>
  );
}
