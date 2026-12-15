/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import {
  Clock3,
  Lock,
  MapPinned,
  Navigation,
  Play,
  Radio,
  Share2,
  ShieldCheck,
  Square,
  Unlock,
  Wifi,
} from 'lucide-react';
import { distanceKm } from '@/service/TripPlanning';
import { loadLeaflet } from '@/service/LeafletLoader';
import { setupMapScrollGuard } from '@/service/LeafletInteractionLock';

export default function LiveTracking({ trip }) {
  const destination =
    trip?.userSelection?.location?.city ||
    trip?.userSelection?.location?.label?.split(',')[0] ||
    'Destination';
  const destCoords = trip?.userSelection?.location?.location;

  const [tracking, setTracking] = useState(false);
  const [position, setPosition] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [speed, setSpeed] = useState(0);
  const [route, setRoute] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [error, setError] = useState('');
  const [mapReady, setMapReady] = useState(false);
  const [mapUnlocked, setMapUnlocked] = useState(false);
  const [shared, setShared] = useState(false);

  const mapWrapRef = useRef(null);
  const mapRef = useRef(null);
  const mapObj = useRef(null);
  const mapGuard = useRef(null);
  const currentMarker = useRef(null);
  const destinationMarker = useRef(null);
  const routeLayer = useRef(null);
  const watchId = useRef(null);
  const lastRouteAt = useRef(0);
  const lastPoint = useRef(null);

  const destinationPoint =
    destCoords && Number.isFinite(Number(destCoords.lat)) && Number.isFinite(Number(destCoords.lng))
      ? [Number(destCoords.lat), Number(destCoords.lng)]
      : null;

  useEffect(() => {
    let active = true;
    loadLeaflet()
      .then((L) => {
        if (!active || !mapRef.current || !mapWrapRef.current) return;
        const map = L.map(mapRef.current, {
          zoomControl: true,
          attributionControl: true,
          scrollWheelZoom: false,
          dragging: false,
          touchZoom: false,
          doubleClickZoom: false,
        }).setView(destinationPoint || [23.2599, 77.4126], 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors',
        }).addTo(map);
        mapObj.current = map;
        mapGuard.current = setupMapScrollGuard(L, map, mapWrapRef.current, {
          onLockChange: (unlocked) => {
            if (active) setMapUnlocked(unlocked);
          },
        });
        setMapReady(true);
        if (destinationPoint) {
          destinationMarker.current = L.circleMarker(destinationPoint, {
            radius: 9,
            color: '#0b4d42',
            weight: 3,
            fillColor: '#55c8ad',
            fillOpacity: 1,
          })
            .addTo(map)
            .bindPopup(`<b>${destination}</b><br/>Destination`);
        }
      })
      .catch(() => {
        if (active) setError('Map service could not be loaded. GPS tracking can still continue.');
      });

    return () => {
      active = false;
      mapGuard.current?.cleanup?.();
      mapGuard.current = null;
      mapObj.current?.remove();
      mapObj.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      if (watchId.current !== null) navigator.geolocation?.clearWatch(watchId.current);
    },
    [],
  );

  useEffect(() => {
    if (!mapReady || !mapObj.current || !position) return;
    const L = window.L;
    const latlng = [position.lat, position.lng];
    if (!currentMarker.current) {
      currentMarker.current = L.circleMarker(latlng, {
        radius: 8,
        color: '#ffffff',
        weight: 4,
        fillColor: '#0b8a76',
        fillOpacity: 1,
      })
        .addTo(mapObj.current)
        .bindPopup('<b>Your live location</b>');
    } else {
      currentMarker.current.setLatLng(latlng);
    }
    if (destinationPoint && destinationMarker.current) {
      destinationMarker.current.setLatLng(destinationPoint);
    }
  }, [position, mapReady, destination]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mapReady || !mapObj.current || !route?.geometry) return;
    const L = window.L;
    if (routeLayer.current) routeLayer.current.remove();
    routeLayer.current = L.geoJSON(route.geometry, {
      style: { color: '#0b8a76', weight: 6, opacity: 0.85 },
    }).addTo(mapObj.current);
    const points = [];
    if (position) points.push([position.lat, position.lng]);
    if (destinationPoint) points.push(destinationPoint);
    if (points.length) mapObj.current.fitBounds(L.latLngBounds(points), { padding: [35, 35] });
  }, [route, mapReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchRoute = async (pos, force = false) => {
    if (!destinationPoint) return;
    if (!force && Date.now() - lastRouteAt.current < 10000) return;
    lastRouteAt.current = Date.now();
    try {
      const params = new URLSearchParams({
        fromLat: pos.lat,
        fromLng: pos.lng,
        toLat: destinationPoint[0],
        toLng: destinationPoint[1],
      });
      const r = await fetch(`/api/route?${params}`);
      if (!r.ok) throw new Error('Route unavailable');
      const data = await r.json();
      const best = data.routes?.[0];
      if (best) {
        setRoute({
          geometry: best.geometry,
          distance: best.distance,
          duration: best.duration,
          steps: best.legs?.flatMap((l) => l.steps || []) || [],
        });
      }
    } catch {
      setError('Live GPS is active, but the road route could not be refreshed right now.');
    }
  };

  const onPosition = (p) => {
    const c = p.coords;
    const next = { lat: c.latitude, lng: c.longitude };
    let calculatedSpeed = Number.isFinite(c.speed) && c.speed >= 0 ? c.speed * 3.6 : 0;
    if (!calculatedSpeed && lastPoint.current) {
      const elapsed = (Date.now() - lastPoint.current.time) / 1000;
      if (elapsed > 1) calculatedSpeed = ((distanceKm(lastPoint.current, next) * 1000) / elapsed) * 3.6;
    }
    setSpeed(Number.isFinite(calculatedSpeed) ? Math.round(calculatedSpeed) : 0);
    lastPoint.current = { ...next, time: Date.now() };
    setPosition(next);
    setAccuracy(Math.round(c.accuracy || 0));
    setLastUpdate(new Date());
    fetchRoute(next);
  };

  const start = () => {
    setError('');
    if (!navigator.geolocation) {
      setError('This browser does not support live GPS location.');
      return;
    }
    if (!destinationPoint) {
      setError('This trip has no destination coordinates, so a live route cannot be calculated.');
      return;
    }
    setTracking(true);
    watchId.current = navigator.geolocation.watchPosition(
      onPosition,
      (e) => {
        const messages = {
          1: 'Location permission was denied. Allow location access to start live tracking.',
          2: 'Your location could not be determined. Check GPS/location services.',
          3: 'GPS timed out. Try again in an open area.',
        };
        setError(messages[e.code] || 'Unable to read your live location.');
        setTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    navigator.geolocation.getCurrentPosition(onPosition, () => {}, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  };

  const stop = () => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setTracking(false);
    setLastUpdate(new Date());
  };

  const share = async () => {
    const url = position
      ? `https://www.openstreetmap.org/?mlat=${position.lat}&mlon=${position.lng}#map=16/${position.lat}/${position.lng}`
      : window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'TripSphere live journey',
          text: `${destination} · live location`,
          url,
        });
      } else {
        await navigator.clipboard?.writeText(url);
      }
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      /* User dismissed share sheet */
    }
  };

  const etaMinutes = route?.duration ? Math.max(1, Math.round(route.duration / 60)) : null;
  const remainingKm = route?.distance
    ? route.distance / 1000
    : position && destinationPoint
      ? distanceKm(position, { lat: destinationPoint[0], lng: destinationPoint[1] })
      : null;

  return (
    <section className="section-block">
      <div className="section-title">
        <div>
          <div className="section-kicker">
            <Radio size={13} /> JOURNEY STATUS
          </div>
          <h2>Live journey tracker</h2>
          <span>Uses your browser&apos;s real GPS position and a live road route to {destination}.</span>
        </div>
        <div className="tracking-actions">
          <button type="button" className="small-btn" onClick={share} disabled={!position}>
            <Share2 size={13} /> {shared ? 'Location shared' : 'Share live position'}
          </button>
          {tracking ? (
            <button type="button" className="small-btn danger-btn" onClick={stop}>
              <Square size={12} /> Stop tracking
            </button>
          ) : (
            <button type="button" className="primary-btn" onClick={start}>
              <Play size={13} /> Start live tracking
            </button>
          )}
        </div>
      </div>

      <div className="tracking-panel real-tracking-panel">
        <div ref={mapWrapRef} className="ts-map-guard-wrap">
          <div className="tracking-map real-map" ref={mapRef}>
            {!mapReady && (
              <div className="map-loading">
                <MapPinned size={18} />
                <span>Loading live map…</span>
              </div>
            )}
          </div>
          {mapReady &&
            (!mapUnlocked ? (
              <button
                type="button"
                className="ts-map-lock-shield"
                onClick={() => mapGuard.current?.unlock?.()}
                aria-label="Click map to unlock zooming and panning"
              >
                <span className="ts-map-lock-badge">
                  <Unlock size={13} aria-hidden="true" /> Click map to interact (page scroll stays active)
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="ts-map-unlock-bar"
                onClick={() => mapGuard.current?.lock?.()}
              >
                <Lock size={13} aria-hidden="true" /> Lock map · Return to page scroll
              </button>
            ))}
        </div>

        <div className="tracking-stats">
          <div>
            <small>GPS status</small>
            <b>
              <span className={`live-dot ${tracking ? 'active' : ''}`} /> {tracking ? 'Live GPS' : 'Not tracking'}
            </b>
            <em>
              {lastUpdate
                ? `Updated ${lastUpdate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                : 'Start tracking to begin'}
            </em>
          </div>
          <div>
            <small>Distance to destination</small>
            <b>{remainingKm != null ? `${remainingKm.toFixed(1)} km` : '—'}</b>
            <em>{etaMinutes ? `${etaMinutes} min by road` : 'Waiting for route'}</em>
          </div>
          <div>
            <small>Current speed</small>
            <b>{speed} km/h</b>
            <em>{accuracy ? `GPS accuracy ±${accuracy} m` : 'Waiting for GPS'}</em>
          </div>
          <div>
            <small>Signal &amp; safety</small>
            <b>
              <Wifi size={15} /> {tracking ? 'Connected' : 'Standby'}
            </b>
            <em>
              <ShieldCheck size={13} /> Location stays in this browser
            </em>
          </div>
        </div>
      </div>

      {error && (
        <div className="tracking-error">
          <Navigation size={14} />
          <span>{error}</span>
        </div>
      )}
      <div className="tracking-disclaimer">
        <Clock3 size={13} /> Real location tracking requires browser location permission and works on
        HTTPS/localhost. TripSphere does not simulate movement or claim a GPS position it has not received.
      </div>
    </section>
  );
}
