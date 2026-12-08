/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import * as am5 from '@amcharts/amcharts5';
import * as am5map from '@amcharts/amcharts5/map';
import am5geodata_worldLow from '@amcharts/amcharts5-geodata/worldLow';
import am5themes_Animated from '@amcharts/amcharts5/themes/Animated';
import {
  ArrowRight,
  ArrowLeftRight,
  Globe2,
  Plane,
  TrainFront,
  Compass,
  RotateCcw,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { assessCorridorFeasibility, haversineDistanceKm } from '@/service/CorridorFeasibility';

const GLOBE_HUBS = [
  { id: 'IN', country: 'India', city: 'New Delhi', label: 'New Delhi, Delhi, India', lat: 28.6139, lng: 77.209 },
  { id: 'CN', country: 'China', city: 'Beijing', label: 'Beijing, China', lat: 39.9042, lng: 116.4074 },
  { id: 'JP', country: 'Japan', city: 'Tokyo', label: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503 },
  { id: 'FR', country: 'France', city: 'Paris', label: 'Paris, Île-de-France, France', lat: 48.8566, lng: 2.3522 },
  { id: 'AE', country: 'United Arab Emirates', city: 'Dubai', label: 'Dubai, United Arab Emirates', lat: 25.2048, lng: 55.2708 },
  { id: 'IT', country: 'Italy', city: 'Rome', label: 'Rome, Lazio, Italy', lat: 41.9028, lng: 12.4964 },
  { id: 'CH', country: 'Switzerland', city: 'Zurich', label: 'Zurich, Switzerland', lat: 47.3769, lng: 8.5417 },
  { id: 'TH', country: 'Thailand', city: 'Bangkok', label: 'Bangkok, Thailand', lat: 13.7563, lng: 100.5018 },
  { id: 'GB', country: 'United Kingdom', city: 'London', label: 'London, England, United Kingdom', lat: 51.5074, lng: -0.1278 },
  { id: 'US', country: 'United States', city: 'New York', label: 'New York, United States', lat: 40.7128, lng: -74.006 },
  { id: 'SG', country: 'Singapore', city: 'Singapore', label: 'Singapore, Singapore', lat: 1.3521, lng: 103.8198 },
  { id: 'ID', country: 'Indonesia', city: 'Bali', label: 'Denpasar, Bali, Indonesia', lat: -8.6705, lng: 115.2126 },
];

const COUNTRY_CENTROIDS = new Map(GLOBE_HUBS.map((hub) => [hub.id, hub]));
const TO_RAD = Math.PI / 180;
const TO_DEG = 180 / Math.PI;

function formatFlightHours(km) {
  if (!Number.isFinite(km)) return '—';
  const hrs = Math.max(1, km / 780 + 0.55);
  const h = Math.floor(hrs);
  const m = Math.round((hrs - h) * 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

// Spherical linear interpolation along true Great Circle arc
function slerpGreatCircle(a, b, t) {
  const lat1 = a.lat * TO_RAD;
  const lon1 = a.lng * TO_RAD;
  const lat2 = b.lat * TO_RAD;
  const lon2 = b.lng * TO_RAD;

  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const sinLat2 = Math.sin(lat2);
  const cosLat2 = Math.cos(lat2);

  const delta = Math.acos(
    Math.max(-1, Math.min(1, sinLat1 * sinLat2 + cosLat1 * cosLat2 * Math.cos(lon2 - lon1)))
  );

  if (delta < 1e-4) {
    return { lat: a.lat, lng: a.lng, bearingDeg: 0 };
  }

  const sinD = Math.sin(delta);
  const A = Math.sin((1 - t) * delta) / sinD;
  const B = Math.sin(t * delta) / sinD;

  const x = A * cosLat1 * Math.cos(lon1) + B * cosLat2 * Math.cos(lon2);
  const y = A * cosLat1 * Math.sin(lon1) + B * cosLat2 * Math.sin(lon2);
  const z = A * sinLat1 + B * sinLat2;

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * TO_DEG;
  const lng = Math.atan2(y, x) * TO_DEG;

  // Bearing at current position toward destination B
  const cLat = lat * TO_RAD;
  const cLon = lng * TO_RAD;
  const dLon = lon2 - cLon;
  const by = Math.sin(dLon) * cosLat2;
  const bx = Math.cos(cLat) * sinLat2 - Math.sin(cLat) * cosLat2 * Math.cos(dLon);
  const bearingDeg = ((Math.atan2(by, bx) * TO_DEG) + 360) % 360;

  return { lat, lng, bearingDeg };
}

function featureCentroid(dataItem) {
  try {
    const geom = dataItem.get('geometry');
    const coords = geom?.coordinates;
    if (!coords) return null;
    const flatten = [];
    const walk = (arr) => {
      if (!Array.isArray(arr)) return;
      if (typeof arr[0] === 'number' && typeof arr[1] === 'number') {
        flatten.push(arr);
      } else {
        arr.forEach(walk);
      }
    };
    walk(coords);
    if (!flatten.length) return null;
    let sumLng = 0;
    let sumLat = 0;
    for (const [lng, lat] of flatten) {
      sumLng += lng;
      sumLat += lat;
    }
    return {
      lng: sumLng / flatten.length,
      lat: sumLat / flatten.length,
    };
  } catch {
    return null;
  }
}

export default function InteractiveGlobe({ onPlanRoute }) {
  const containerRef = useRef(null);
  const rootRef = useRef(null);
  const chartRef = useRef(null);
  const bgSeriesRef = useRef(null);
  const graticuleSeriesRef = useRef(null);
  const polygonSeriesRef = useRef(null);
  const pointSeriesRef = useRef(null);
  const lineSeriesRef = useRef(null);
  const planeSeriesRef = useRef(null);
  const planeGraphicsRef = useRef(null);
  const interactionLockRef = useRef(false);

  const { theme, motionEnabled } = useTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const [originHub, setOriginHub] = useState(null);
  const [destHub, setDestHub] = useState(null);
  const [pickTarget, setPickTarget] = useState('origin');

  const pickTargetRef = useRef(pickTarget);
  pickTargetRef.current = pickTarget;

  const hasRoute = Boolean(originHub && destHub && originHub.id !== destHub.id);
  const hasRouteRef = useRef(hasRoute);
  hasRouteRef.current = hasRoute;

  const distanceKm = useMemo(
    () => (hasRoute ? haversineDistanceKm(originHub, destHub) : null),
    [hasRoute, originHub, destHub]
  );
  const flightEta = useMemo(() => formatFlightHours(distanceKm), [distanceKm]);
  const corridor = useMemo(
    () => (originHub && destHub ? assessCorridorFeasibility(originHub, destHub) : null),
    [originHub, destHub]
  );

  // Initialize amCharts 3D Orthographic Globe + continuous rotation
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const isDark = themeRef.current === 'dark';
    const root = am5.Root.new(el);
    rootRef.current = root;
    if (motionEnabled) {
      root.setThemes([am5themes_Animated.new(root)]);
    }
    root._logo?.dispose();

    const chart = root.container.children.push(
      am5map.MapChart.new(root, {
        panX: 'rotateX',
        panY: 'rotateY',
        wheelY: 'none',
        projection: am5map.geoOrthographic(),
        paddingBottom: 16,
        paddingTop: 16,
        paddingLeft: 16,
        paddingRight: 16,
        rotationX: -20,
        rotationY: -22,
      })
    );
    chartRef.current = chart;

    const backgroundSeries = chart.series.push(am5map.MapPolygonSeries.new(root, {}));
    backgroundSeries.mapPolygons.template.setAll({
      fill: am5.color(isDark ? 0x0f2220 : 0xddebe6),
      fillOpacity: 1,
      strokeOpacity: 0,
    });
    backgroundSeries.data.push({ geometry: am5map.getGeoRectangle(90, 180, -90, -180) });
    bgSeriesRef.current = backgroundSeries;

    const graticuleSeries = chart.series.push(am5map.GraticuleSeries.new(root, {}));
    graticuleSeries.mapLines.template.setAll({
      stroke: am5.color(isDark ? 0xffffff : 0x0b7a69),
      strokeOpacity: isDark ? 0.08 : 0.12,
    });
    graticuleSeriesRef.current = graticuleSeries;

    const polygonSeries = chart.series.push(
      am5map.MapPolygonSeries.new(root, {
        geoJSON: am5geodata_worldLow,
        exclude: ['AQ'],
      })
    );
    polygonSeriesRef.current = polygonSeries;

    polygonSeries.mapPolygons.template.setAll({
      tooltipText: '{name}',
      toggleKey: 'active',
      interactive: true,
      fill: am5.color(isDark ? 0x1e3531 : 0x99bdb3),
      stroke: am5.color(isDark ? 0x0b1715 : 0xf6f4ef),
      strokeWidth: 0.7,
      cursorOverStyle: 'pointer',
    });

    polygonSeries.mapPolygons.template.states.create('hover', {
      fill: am5.color(isDark ? 0x2a6157 : 0x3b8c7d),
    });

    polygonSeries.mapPolygons.template.states.create('active', {
      fill: am5.color(isDark ? 0x22b89f : 0x0b7a69),
    });

    polygonSeries.mapPolygons.template.events.on('click', (ev) => {
      const dataItem = ev.target.dataItem;
      const ctx = dataItem?.dataContext;
      if (!ctx?.id) return;

      const known = COUNTRY_CENTROIDS.get(ctx.id);
      const center = known || featureCentroid(dataItem);
      if (!center) return;

      const selectedHub = known || {
        id: ctx.id,
        country: ctx.name,
        city: ctx.name,
        label: ctx.name,
        lat: Number(center.lat.toFixed(3)),
        lng: Number(center.lng.toFixed(3)),
      };

      if (pickTargetRef.current === 'origin') {
        setOriginHub(selectedHub);
        setPickTarget('destination');
      } else {
        setDestHub(selectedHub);
      }
    });

    const lineSeries = chart.series.push(am5map.MapLineSeries.new(root, {}));
    lineSeries.mapLines.template.setAll({
      stroke: am5.color(isDark ? 0x7ae4d1 : 0x0b7a69),
      strokeWidth: 2.8,
      strokeOpacity: 0.92,
      strokeDasharray: [6, 5],
    });
    lineSeriesRef.current = lineSeries;

    const pointSeries = chart.series.push(am5map.MapPointSeries.new(root, {}));
    pointSeries.bullets.push((bulletRoot, _series, dataItem) => {
      const container = am5.Container.new(bulletRoot, {});
      const isDest = dataItem?.dataContext?.role === 'destination';
      const darkNow = themeRef.current === 'dark';
      container.children.push(
        am5.Circle.new(bulletRoot, {
          radius: isDest ? 7 : 6,
          fill: am5.color(isDest ? (darkNow ? 0x7ae4d1 : 0x085f52) : darkNow ? 0x22b89f : 0x0b7a69),
          stroke: am5.color(0xffffff),
          strokeWidth: 2.2,
          tooltipText: '{title}',
        })
      );
      return am5.Bullet.new(bulletRoot, { sprite: container });
    });
    pointSeriesRef.current = pointSeries;

    const planeSeries = chart.series.push(am5map.MapPointSeries.new(root, {}));
    const planeGraphics = am5.Graphics.new(root, {
      svgPath:
        'm2,106h28l24,30h72l-44,-133h35l80,132h98c21,0 21,34 0,34l-98,0 -80,134h-35l43,-133h-71l-24,30h-28l15,-47',
      scale: 0.095,
      centerY: am5.p50,
      centerX: am5.p50,
      fill: am5.color(isDark ? 0xffffff : 0x0d1614),
      stroke: am5.color(isDark ? 0x22b89f : 0xffffff),
      strokeWidth: 7,
    });
    planeSeries.bullets.push(() => am5.Bullet.new(root, { sprite: planeGraphics }));
    planeSeriesRef.current = planeSeries;
    planeGraphicsRef.current = planeGraphics;

    if (motionEnabled) {
      chart.appear(750, 80);
    }

    // Smooth continuous idle globe spin (pauses when dragging or route locked)
    const onDown = () => { interactionLockRef.current = true; };
    const onUp = () => {
      window.setTimeout(() => { interactionLockRef.current = false; }, 1200);
    };
    el.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    let spinRaf = 0;
    let lastTs = performance.now();
    const spinLoop = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (motionEnabled && !interactionLockRef.current && !hasRouteRef.current && chart && !chart.isDisposed()) {
        const curX = Number(chart.get('rotationX') || 0);
        chart.set('rotationX', curX + dt * 11.5);
      }
      spinRaf = window.requestAnimationFrame(spinLoop);
    };
    if (motionEnabled) {
      spinRaf = window.requestAnimationFrame(spinLoop);
    }

    return () => {
      window.cancelAnimationFrame(spinRaf);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      root.dispose();
      rootRef.current = null;
      chartRef.current = null;
      bgSeriesRef.current = null;
      graticuleSeriesRef.current = null;
      polygonSeriesRef.current = null;
      pointSeriesRef.current = null;
      lineSeriesRef.current = null;
      planeSeriesRef.current = null;
      planeGraphicsRef.current = null;
    };
  }, [motionEnabled]);

  // Dynamic theme update without disposing am5.Root
  useEffect(() => {
    if (!rootRef.current || rootRef.current.isDisposed()) return;
    const isDark = theme === 'dark';
    const bg = bgSeriesRef.current;
    const grat = graticuleSeriesRef.current;
    const polys = polygonSeriesRef.current;
    const lines = lineSeriesRef.current;
    const points = pointSeriesRef.current;
    const planeG = planeGraphicsRef.current;

    if (bg) bg.mapPolygons.each((p) => p.set('fill', am5.color(isDark ? 0x0f2220 : 0xddebe6)));
    if (grat) {
      grat.mapLines.template.setAll({
        stroke: am5.color(isDark ? 0xffffff : 0x0b7a69),
        strokeOpacity: isDark ? 0.08 : 0.12,
      });
    }
    if (polys) {
      polys.mapPolygons.template.setAll({
        fill: am5.color(isDark ? 0x1e3531 : 0x99bdb3),
        stroke: am5.color(isDark ? 0x0b1715 : 0xf6f4ef),
      });
      polys.mapPolygons.template.states.create('hover', {
        fill: am5.color(isDark ? 0x2a6157 : 0x3b8c7d),
      });
      polys.mapPolygons.template.states.create('active', {
        fill: am5.color(isDark ? 0x22b89f : 0x0b7a69),
      });
      polys.mapPolygons.each((p) => {
        p.set(
          'fill',
          am5.color(p.get('active') ? (isDark ? 0x22b89f : 0x0b7a69) : isDark ? 0x1e3531 : 0x99bdb3)
        );
        p.set('stroke', am5.color(isDark ? 0x0b1715 : 0xf6f4ef));
      });
    }
    if (lines) {
      lines.mapLines.template.setAll({
        stroke: am5.color(isDark ? 0x7ae4d1 : 0x0b7a69),
      });
      lines.mapLines.each((l) => l.set('stroke', am5.color(isDark ? 0x7ae4d1 : 0x0b7a69)));
    }
    if (points) {
      points.dataItems.forEach((di) => {
        const isDest = di.dataContext?.role === 'destination';
        di.bullets?.forEach((b) => {
          const sprite = b.get('sprite');
          sprite?.children?.each((child) => {
            child.set(
              'fill',
              am5.color(isDest ? (isDark ? 0x7ae4d1 : 0x085f52) : isDark ? 0x22b89f : 0x0b7a69)
            );
          });
        });
      });
    }
    if (planeG && !planeG.isDisposed()) {
      planeG.setAll({
        fill: am5.color(isDark ? 0xffffff : 0x0d1614),
        stroke: am5.color(isDark ? 0x22b89f : 0xffffff),
      });
    }
  }, [theme]);

  // Smooth rotation to selection + spherical great-circle animated plane loop
  useEffect(() => {
    const root = rootRef.current;
    const chart = chartRef.current;
    const polygonSeries = polygonSeriesRef.current;
    const lineSeries = lineSeriesRef.current;
    const pointSeries = pointSeriesRef.current;
    const planeSeries = planeSeriesRef.current;
    const planeG = planeGraphicsRef.current;

    if (
      !root ||
      root.isDisposed() ||
      !chart ||
      chart.isDisposed() ||
      !lineSeries ||
      !pointSeries ||
      !planeSeries
    ) {
      return undefined;
    }

    if (polygonSeries) {
      polygonSeries.mapPolygons.each((poly) => {
        const id = poly.dataItem?.dataContext?.id;
        poly.set('active', id === originHub?.id || id === destHub?.id);
      });
    }

    const activeFocus =
      originHub && destHub
        ? slerpGreatCircle(originHub, destHub, 0.5)
        : destHub || originHub;

    if (activeFocus) {
      const clampedLat = Math.max(-55, Math.min(55, activeFocus.lat));
      if (!motionEnabled) {
        chart.set('rotationX', -activeFocus.lng);
        chart.set('rotationY', -clampedLat);
      } else {
        chart.animate({
          key: 'rotationX',
          to: -activeFocus.lng,
          duration: 1050,
          easing: am5.ease.inOut(am5.ease.cubic),
        });
        chart.animate({
          key: 'rotationY',
          to: -clampedLat,
          duration: 1050,
          easing: am5.ease.inOut(am5.ease.cubic),
        });
      }
    }

    const pts = [];
    if (originHub) {
      pts.push({
        id: 'origin',
        role: 'origin',
        title: `Origin: ${originHub.city} (${originHub.country})`,
        geometry: { type: 'Point', coordinates: [originHub.lng, originHub.lat] },
      });
    }
    if (destHub) {
      pts.push({
        id: 'destination',
        role: 'destination',
        title: `Destination: ${destHub.city} (${destHub.country})`,
        geometry: { type: 'Point', coordinates: [destHub.lng, destHub.lat] },
      });
    }
    pointSeries.data.setAll(pts);

    if (!hasRoute) {
      lineSeries.data.setAll([]);
      planeSeries.data.setAll([]);
      return undefined;
    }

    lineSeries.data.setAll([
      {
        id: 'flight-arc',
        geometry: {
          type: 'LineString',
          coordinates: [
            [originHub.lng, originHub.lat],
            [destHub.lng, destHub.lat],
          ],
        },
      },
    ]);

    const mid = slerpGreatCircle(originHub, destHub, 0.5);
    planeSeries.data.setAll([
      {
        geometry: {
          type: 'Point',
          coordinates: [mid.lng, mid.lat],
        },
      },
    ]);

    if (!motionEnabled) {
      if (planeG && !planeG.isDisposed()) {
        planeG.set('rotation', mid.bearingDeg - 90);
      }
      return undefined;
    }

    let rafId = 0;
    const cycleMs = 3800;
    const pauseMs = 450;
    const totalMs = cycleMs + pauseMs;
    const t0 = performance.now();

    const animatePlane = (now) => {
      if (!rootRef.current || rootRef.current.isDisposed()) return;
      const elapsed = (now - t0) % totalMs;
      const rawT = Math.min(1, elapsed / cycleMs);
      const easedT = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      const pos = slerpGreatCircle(originHub, destHub, easedT);
      // Takeoff -> Climb -> Cruise -> Descent -> Land scale curve
      const altitudeArc = Math.sin(Math.PI * easedT);
      const dynamicScale = 0.048 + altitudeArc * 0.068;

      const dataItem = planeSeries.dataItems[0];
      if (dataItem && !dataItem.isDisposed()) {
        dataItem.set('geometry', { type: 'Point', coordinates: [pos.lng, pos.lat] });
        if (planeG && !planeG.isDisposed()) {
          planeG.set('rotation', pos.bearingDeg - 90);
          planeG.set('scale', dynamicScale);
        }
      }

      // Dynamically trace traveled corridor up to current plane coordinate
      const arcCoords = [[originHub.lng, originHub.lat]];
      const steps = 16;
      const currentStep = Math.max(1, Math.round(easedT * steps));
      for (let s = 1; s <= currentStep; s += 1) {
        const pt = slerpGreatCircle(originHub, destHub, (s / currentStep) * easedT);
        arcCoords.push([pt.lng, pt.lat]);
      }
      const lineItem = lineSeries.getDataItemById('flight-arc');
      if (lineItem && !lineItem.isDisposed()) {
        lineItem.set('geometry', { type: 'LineString', coordinates: arcCoords });
      }

      rafId = window.requestAnimationFrame(animatePlane);
    };

    rafId = window.requestAnimationFrame(animatePlane);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [originHub, destHub, hasRoute, motionEnabled]);

  const swapHubs = () => {
    setOriginHub(destHub);
    setDestHub(originHub);
  };

  const resetGlobe = () => {
    setOriginHub(null);
    setDestHub(null);
    setPickTarget('origin');
  };

  const handleHubPick = (hub) => {
    if (pickTarget === 'origin') {
      setOriginHub(hub);
      setPickTarget('destination');
    } else {
      setDestHub(hub);
    }
  };

  const launchRoute = () => {
    if (!originHub || !destHub) return;
    onPlanRoute?.({
      origin: {
        label: originHub.label,
        city: originHub.city,
        country: originHub.country,
        location: { lat: originHub.lat, lng: originHub.lng },
        source: 'globe',
      },
      destination: {
        label: destHub.label,
        city: destHub.city,
        country: destHub.country,
        location: { lat: destHub.lat, lng: destHub.lng },
        source: 'globe',
      },
    });
  };

  return (
    <div className="ts-globe-stage">
      <div className="ts-globe-bar">
        <div className="ts-globe-mode">
          <button
            type="button"
            aria-pressed={pickTarget === 'origin'}
            className={pickTarget === 'origin' ? 'active' : ''}
            onClick={() => setPickTarget('origin')}
          >
            <span>1. From</span>
            <strong>{originHub ? originHub.country : 'Select origin'}</strong>
          </button>
          <button
            type="button"
            className="ts-globe-swap"
            onClick={swapHubs}
            disabled={!originHub && !destHub}
            aria-label="Swap origin and destination"
          >
            <ArrowLeftRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-pressed={pickTarget === 'destination'}
            className={pickTarget === 'destination' ? 'active' : ''}
            onClick={() => setPickTarget('destination')}
          >
            <span>2. To</span>
            <strong>{destHub ? destHub.country : 'Select destination'}</strong>
          </button>
        </div>

        <div className="ts-globe-controls-right">
          <span className="ts-globe-hint">
            <Globe2 size={14} aria-hidden="true" />
            {pickTarget === 'origin'
              ? 'Click a departure country on the globe'
              : 'Now click your destination country'}
          </span>
          {(originHub || destHub) && (
            <button
              type="button"
              className="ts-globe-reset"
              onClick={resetGlobe}
              aria-label="Reset globe selection"
            >
              <RotateCcw size={13} aria-hidden="true" /> Reset
            </button>
          )}
        </div>
      </div>

      <div className="ts-globe-canvas-wrap">
        <div
          ref={containerRef}
          className="ts-globe-canvas"
          role="region"
          aria-label="Interactive 3D travel globe"
        />
        {!originHub && !destHub && (
          <div className="ts-globe-empty-pill" aria-hidden="true">
            Choose departure country first, then destination — watch the plane fly the route
          </div>
        )}
      </div>

      <div className="ts-globe-presets" aria-label="Quick country selection">
        {GLOBE_HUBS.map((hub) => {
          const isSelected = hub.id === destHub?.id || hub.id === originHub?.id;
          return (
            <button
              type="button"
              key={hub.id}
              aria-pressed={isSelected}
              className={`ts-preset-chip${isSelected ? ' active' : ''}`}
              onClick={() => handleHubPick(hub)}
            >
              {hub.country}
            </button>
          );
        })}
      </div>

      <div className="ts-globe-footer">
        <div className="ts-globe-telemetry">
          <div>
            <small>SELECTED ROUTE</small>
            <b>
              {originHub ? originHub.city : '—'} to {destHub ? destHub.city : '—'}
            </b>
          </div>
          <div>
            <small>GREAT CIRCLE</small>
            <b className="tabular-nums">
              {hasRoute ? `${distanceKm.toLocaleString('en-IN')} km · ~${flightEta}` : 'Pick two countries'}
            </b>
          </div>
          <div>
            <small>FEASIBLE TRANSIT</small>
            <b>
              {corridor ? (
                corridor.flightOnly ? (
                  <>
                    <Plane size={13} aria-hidden="true" /> {corridor.summary}
                  </>
                ) : (
                  <>
                    <TrainFront size={13} aria-hidden="true" /> {corridor.summary}
                  </>
                )
              ) : (
                'Shown once route is chosen'
              )}
            </b>
          </div>
        </div>

        <button
          type="button"
          className="ts-btn-primary"
          disabled={!originHub || !destHub}
          onClick={launchRoute}
          data-cursor="Plan"
        >
          <Compass size={16} aria-hidden="true" /> Build itinerary{' '}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
