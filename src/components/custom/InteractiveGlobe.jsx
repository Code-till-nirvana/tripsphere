/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import * as am5 from '@amcharts/amcharts5';
import * as am5map from '@amcharts/amcharts5/map';
import am5geodata_worldLow from '@amcharts/amcharts5-geodata/worldLow';
import am5themes_Animated from '@amcharts/amcharts5/themes/Animated';
import { ArrowRight, ArrowLeftRight, Globe2, Plane, TrainFront, Compass } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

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

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
}

function formatFlightHours(km) {
  const hrs = Math.max(1, km / 780 + 0.55);
  const h = Math.floor(hrs);
  const m = Math.round((hrs - h) * 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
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
  const planeAnimRef = useRef(null);

  const { theme } = useTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const [originHub, setOriginHub] = useState(GLOBE_HUBS[0]); // India
  const [destHub, setDestHub] = useState(GLOBE_HUBS[1]); // China
  const [pickTarget, setPickTarget] = useState('destination');

  const pickTargetRef = useRef(pickTarget);
  pickTargetRef.current = pickTarget;

  const isInternational = originHub.id !== destHub.id;
  const distanceKm = useMemo(() => haversineKm(originHub, destHub), [originHub, destHub]);
  const flightEta = useMemo(() => formatFlightHours(distanceKm), [distanceKm]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const isDark = themeRef.current === 'dark';

    const root = am5.Root.new(el);
    rootRef.current = root;
    if (!prefersReduced) {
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
        rotationX: -77,
        rotationY: -26,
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
      strokeOpacity: isDark ? 0.06 : 0.1,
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
      stroke: am5.color(isDark ? 0xe0a458 : 0xc27d2b),
      strokeWidth: 2.4,
      strokeOpacity: 0.9,
      strokeDasharray: [5, 4],
    });
    lineSeriesRef.current = lineSeries;

    const pointSeries = chart.series.push(am5map.MapPointSeries.new(root, {}));
    pointSeries.bullets.push((bulletRoot, _series, dataItem) => {
      const container = am5.Container.new(bulletRoot, {});
      const isDest = dataItem?.dataContext?.role === 'destination';
      const darkNow = themeRef.current === 'dark';
      container.children.push(
        am5.Circle.new(bulletRoot, {
          radius: isDest ? 6.5 : 5.5,
          fill: am5.color(isDest ? (darkNow ? 0xe0a458 : 0xc27d2b) : darkNow ? 0x22b89f : 0x0b7a69),
          stroke: am5.color(0xffffff),
          strokeWidth: 2,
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
      scale: 0.085,
      centerY: am5.p50,
      centerX: am5.p50,
      fill: am5.color(isDark ? 0xf6f4ef : 0x10231f),
      stroke: am5.color(isDark ? 0x0a0f0e : 0xffffff),
      strokeWidth: 6,
    });
    planeSeries.bullets.push(() => am5.Bullet.new(root, { sprite: planeGraphics }));
    planeSeriesRef.current = planeSeries;
    planeGraphicsRef.current = planeGraphics;

    if (!prefersReduced) {
      chart.appear(800, 100);
    }

    return () => {
      planeAnimRef.current?.stop();
      planeAnimRef.current = null;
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
  }, []);

  useEffect(() => {
    if (!rootRef.current || rootRef.current.isDisposed()) return;
    const isDark = theme === 'dark';
    const bg = bgSeriesRef.current;
    const grat = graticuleSeriesRef.current;
    const polys = polygonSeriesRef.current;
    const lines = lineSeriesRef.current;
    const points = pointSeriesRef.current;
    const planeG = planeGraphicsRef.current;

    if (bg) {
      bg.mapPolygons.each((p) => p.set('fill', am5.color(isDark ? 0x0f2220 : 0xddebe6)));
    }
    if (grat) {
      grat.mapLines.template.setAll({
        stroke: am5.color(isDark ? 0xffffff : 0x0b7a69),
        strokeOpacity: isDark ? 0.06 : 0.1,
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
        p.set('fill', am5.color(p.get('active') ? (isDark ? 0x22b89f : 0x0b7a69) : isDark ? 0x1e3531 : 0x99bdb3));
        p.set('stroke', am5.color(isDark ? 0x0b1715 : 0xf6f4ef));
      });
    }
    if (lines) {
      lines.mapLines.template.setAll({
        stroke: am5.color(isDark ? 0xe0a458 : 0xc27d2b),
      });
      lines.mapLines.each((l) => l.set('stroke', am5.color(isDark ? 0xe0a458 : 0xc27d2b)));
    }
    if (points) {
      points.dataItems.forEach((di) => {
        const isDest = di.dataContext?.role === 'destination';
        di.bullets?.forEach((b) => {
          const sprite = b.get('sprite');
          sprite?.children?.each((child) => {
            child.set('fill', am5.color(isDest ? (isDark ? 0xe0a458 : 0xc27d2b) : isDark ? 0x22b89f : 0x0b7a69));
          });
        });
      });
    }
    if (planeG && !planeG.isDisposed()) {
      planeG.setAll({
        fill: am5.color(isDark ? 0xf6f4ef : 0x10231f),
        stroke: am5.color(isDark ? 0x0a0f0e : 0xffffff),
      });
    }
  }, [theme]);

  useEffect(() => {
    const root = rootRef.current;
    const chart = chartRef.current;
    const polygonSeries = polygonSeriesRef.current;
    const lineSeries = lineSeriesRef.current;
    const pointSeries = pointSeriesRef.current;
    const planeSeries = planeSeriesRef.current;

    if (!root || root.isDisposed() || !chart || chart.isDisposed() || !lineSeries || !pointSeries || !planeSeries) {
      return undefined;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (polygonSeries) {
      polygonSeries.mapPolygons.each((poly) => {
        const id = poly.dataItem?.dataContext?.id;
        poly.set('active', id === originHub.id || id === destHub.id);
      });
    }

    const midLng = (originHub.lng + destHub.lng) / 2;
    const midLat = (originHub.lat + destHub.lat) / 2;
    const targetLon = Math.abs(originHub.lng - destHub.lng) > 150 ? destHub.lng : midLng;
    const targetLat = Math.abs(originHub.lng - destHub.lng) > 150 ? destHub.lat : midLat;
    const clampedLat = Math.max(-55, Math.min(55, targetLat));

    if (prefersReduced) {
      chart.set('rotationX', -targetLon);
      chart.set('rotationY', -clampedLat);
    } else {
      chart.animate({
        key: 'rotationX',
        to: -targetLon,
        duration: 1000,
        easing: am5.ease.inOut(am5.ease.cubic),
      });
      chart.animate({
        key: 'rotationY',
        to: -clampedLat,
        duration: 1000,
        easing: am5.ease.inOut(am5.ease.cubic),
      });
    }

    pointSeries.data.setAll([
      {
        id: 'origin',
        role: 'origin',
        title: `Origin: ${originHub.city} (${originHub.country})`,
        geometry: { type: 'Point', coordinates: [originHub.lng, originHub.lat] },
      },
      {
        id: 'destination',
        role: 'destination',
        title: `Destination: ${destHub.city} (${destHub.country})`,
        geometry: { type: 'Point', coordinates: [destHub.lng, destHub.lat] },
      },
    ]);

    planeAnimRef.current?.stop();
    planeAnimRef.current = null;

    if (!isInternational) {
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

    const lineDataItem = lineSeries.getDataItemById('flight-arc');
    if (lineDataItem) {
      planeSeries.data.setAll([
        {
          positionOnLine: prefersReduced ? 0.5 : 0,
          autoRotate: true,
          autoRotateAngle: 0,
          lineDataItem,
        },
      ]);

      const planeDataItem = planeSeries.dataItems[0];
      if (planeDataItem && !prefersReduced) {
        planeAnimRef.current = planeDataItem.animate({
          key: 'positionOnLine',
          from: 0,
          to: 1,
          duration: 3800,
          loops: Infinity,
          easing: am5.ease.inOut(am5.ease.quad),
        });
      }
    }

    return undefined;
  }, [originHub, destHub, isInternational]);

  const swapHubs = () => {
    setOriginHub(destHub);
    setDestHub(originHub);
  };

  const launchRoute = () => {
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
    <div className="ts-globe-stage" data-cursor="Drag Globe">
      <div className="ts-globe-bar">
        <div className="ts-globe-mode">
          <button
            type="button"
            aria-pressed={pickTarget === 'origin'}
            className={pickTarget === 'origin' ? 'active' : ''}
            onClick={() => setPickTarget('origin')}
          >
            <span>From</span>
            <strong>{originHub.country}</strong>
          </button>
          <button
            type="button"
            className="ts-globe-swap"
            onClick={swapHubs}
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
            <span>To</span>
            <strong>{destHub.country}</strong>
          </button>
        </div>

        <span className="ts-globe-hint">
          <Globe2 size={14} aria-hidden="true" />
          Click any country on the globe to set {pickTarget}
        </span>
      </div>

      <div className="ts-globe-canvas-wrap">
        <div
          ref={containerRef}
          className="ts-globe-canvas"
          role="region"
          aria-label="Interactive 3D travel globe"
        />
      </div>

      <div className="ts-globe-presets" aria-label="Quick destination presets">
        {GLOBE_HUBS.map((hub) => {
          const isSelected = hub.id === destHub.id || hub.id === originHub.id;
          return (
            <button
              type="button"
              key={hub.id}
              aria-pressed={isSelected}
              className={`ts-preset-chip${isSelected ? ' active' : ''}`}
              onClick={() => {
                if (pickTarget === 'origin') {
                  setOriginHub(hub);
                  setPickTarget('destination');
                } else {
                  setDestHub(hub);
                }
              }}
            >
              {hub.country}
            </button>
          );
        })}
      </div>

      <div className="ts-globe-footer">
        <div className="ts-globe-telemetry">
          <div>
            <small>AIR CORRIDOR</small>
            <b>
              {originHub.city} to {destHub.city}
            </b>
          </div>
          <div>
            <small>GREAT CIRCLE</small>
            <b className="tabular-nums">{distanceKm.toLocaleString('en-IN')} km · ~{flightEta}</b>
          </div>
          <div>
            <small>TRANSIT MIX</small>
            <b>
              {isInternational ? (
                <>
                  <Plane size={13} aria-hidden="true" /> International flight + local rail/cab
                </>
              ) : (
                <>
                  <TrainFront size={13} aria-hidden="true" /> Domestic flights, rail &amp; highway
                </>
              )}
            </b>
          </div>
        </div>

        <button type="button" className="ts-btn-primary" onClick={launchRoute} data-cursor="Plan">
          <Compass size={16} aria-hidden="true" /> Build itinerary <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
