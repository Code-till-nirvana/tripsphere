import { useEffect, useMemo, useRef, useState } from 'react';
/* eslint-disable react/prop-types */
import {
  ArrowDownUp, ArrowLeftRight, BusFront, CalendarDays, CarFront, Check,
  ExternalLink, Fuel, Lock, MapPin, Plane, RefreshCw, Route, TrainFront, Unlock, Users, Wallet
} from 'lucide-react';
import GoogleAddressAutocomplete from '@/components/custom/GoogleAddressAutocomplete';
import { buildProviderSearchUrl, getLiveTrains, getRoadRoute, searchRailStations } from '@/service/TravelApi';
import { addCalendarDays, formatIndiaCalendarDate, getIndiaCalendarDate, normalizeCalendarDate } from '@/service/TravelSearch';
import { calculateRoundTripCost, estimateVehicleCost, formatTravelDuration, rankCompleteRoundTrips, VEHICLE_PROFILES } from '@/service/TravelComparison';
import { getFuelPrices, fuelPriceForVehicle } from '@/service/FuelPriceService';
import { getTollQuote } from '@/service/TollCalculationService';
import { searchBuses } from '@/service/BusSearchService';
import { searchFlights } from '@/service/FlightSearchService';
import { assessCorridorFeasibility } from '@/service/CorridorFeasibility';
import { loadLeaflet } from '@/service/LeafletLoader';
import { setupMapScrollGuard } from '@/service/LeafletInteractionLock';
import { useTheme } from '@/context/ThemeContext';
import TransportModeAnimation from './TransportModeAnimation';
import './TransportComparison.css';

const MODES = [
  { id: 'car', title: 'Private Car', subtitle: 'Road route and running cost', Icon: CarFront },
  { id: 'bus', title: 'Bus', subtitle: 'Operator inventory and fares', Icon: BusFront },
  { id: 'train', title: 'Train', subtitle: 'Date matched schedules', Icon: TrainFront },
  { id: 'flight', title: 'Flight', subtitle: 'Airline search and fares', Icon: Plane }
];
const TRAIN_CLASSES = ['ALL', 'SL', '3E', '3A', '2A', '1A', 'CC', 'EC', '2S'];
const BUS_TYPES = ['Any type', 'AC Sleeper', 'Non-AC Sleeper', 'AC Seater', 'Volvo / Premium AC'];
const DIRECTION_NAMES = { outbound: 'Outbound', return: 'Return' };
const preferenceKey = (trip) => `tripsphere:smart-comparison:${trip?.id || 'new'}`;
const readPreferences = (trip) => { try { return JSON.parse(localStorage.getItem(preferenceKey(trip)) || '{}'); } catch { return {}; } };
const cityName = (place) => String(place?.city || place?.label || place || '').split(',')[0].trim();
const cityValue = (value) => value ? { label: value.label || value.city || '', city: value.city || value.label?.split(',')[0] || '', country: value.country || '', location: value.location || null } : { label: '', city: '', location: null };
const typedPlace = (label) => ({ label, city: label.split(',')[0].trim(), location: null });
const travellerCount = (value) => Math.max(1, Number(String(value?.label || value || '').match(/\d+/)?.[0]) || 1);
const money = (value) => Number.isFinite(Number(value)) ? `₹${Math.round(value).toLocaleString('en-IN')}` : 'Unavailable';
const routeData = (result, index = 0) => result?.road?.routes?.[index] || result?.road?.routes?.[0] || null;
const railBookingUrl = (from, to, date, trainClass) => buildProviderSearchUrl('redrail', from, to, date, trainClass);
const modeMeta = (mode) => MODES.find((item) => item.id === mode) || MODES[0];

function Metric({ label, value, note }) {
  return <div className="stc-metric"><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</div>;
}

function StationPicker({ id, label, city, value, onChange }) {
  const [query, setQuery] = useState(value?.name || cityName(city));
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const searchController = useRef(null);
  useEffect(() => { setQuery(value?.name || cityName(city)); }, [city, value?.name]);
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2 || (value?.name === term && value?.code)) { setItems([]); return undefined; }
    const timer = window.setTimeout(async () => {
      searchController.current?.abort();
      const controller = new AbortController();
      searchController.current = controller;
      const result = await searchRailStations(term, { signal: controller.signal });
      if (!controller.signal.aborted) setItems(result.stations || []);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query, value?.name, value?.code]);
  return <div className="stc-station-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} value={query} autoComplete="off" onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 150)} onChange={(event) => { setQuery(event.target.value); onChange({ name: event.target.value, code: '' }); setOpen(true); }} placeholder={`${cityName(city)} station`} />
    {open && items.length > 0 && <div className="stc-station-list" role="listbox">{items.map((station) => <button type="button" key={station.code} onMouseDown={(event) => event.preventDefault()} onClick={() => { setQuery(`${station.name} (${station.code})`); onChange({ name: station.name, code: station.code }); setItems([]); setOpen(false); }}><span>{station.name}</span><b>{station.code}</b></button>)}</div>}
    <small>{value?.code ? `Station code ${value.code}` : 'Choose a railway station from suggestions, or use the city default.'}</small>
  </div>;
}

function RouteSketch({ route, from, to }) {
  const source = route?.geometry?.coordinates;
  if (!Array.isArray(source) || source.length < 2) return <div className="stc-route-map stc-route-map-empty"><MapPin size={22}/><span>Select matching cities to see the calculated road trace.</span></div>;
  const stride = Math.max(1, Math.ceil(source.length / 180));
  const coords = source.filter((_, index) => index % stride === 0);
  if (coords.at(-1) !== source.at(-1)) coords.push(source.at(-1));
  const lngs = coords.map((point) => Number(point[0]));
  const lats = coords.map((point) => Number(point[1]));
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs), minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const width = maxLng - minLng || 1, height = maxLat - minLat || 1;
  const points = coords.map(([lng, lat]) => [20 + ((lng - minLng) / width) * 760, 18 + ((maxLat - lat) / height) * 154]);
  const path = points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return <div className="stc-route-map" role="img" aria-label={`OSRM road route trace from ${from} to ${to}`}>
    <div className="stc-map-label"><span><MapPin size={13}/> {from}</span><ArrowLeftRight size={15}/><span><MapPin size={13}/> {to}</span></div>
    <svg viewBox="0 0 800 190" preserveAspectRatio="none" aria-hidden="true"><path className="stc-route-shadow" d={path}/><path className="stc-route-line" d={path}/><circle cx={points[0][0]} cy={points[0][1]} r="6"/><circle cx={points.at(-1)[0]} cy={points.at(-1)[1]} r="6"/></svg>
    <small>Route geometry from OSRM · stylized trace, not a turn-by-turn navigation map</small>
  </div>;
}

function RoadRouteMap({ route, from, to }) {
  const element = useRef(null);
  const wrapRef = useRef(null);
  const guardRef = useRef(null);
  const [error, setError] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => {
    const coordinates = route?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2 || !element.current) return undefined;
    let active = true;
    let map;
    loadLeaflet().then((L) => {
      if (!active || !element.current) return;
      map = L.map(element.current, { scrollWheelZoom: false, dragging: false, touchZoom: false, doubleClickZoom: false, zoomControl: true, attributionControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(map);
      const line = L.geoJSON({ type: 'LineString', coordinates }, { style: { color: '#078570', weight: 5, opacity: 0.88 } }).addTo(map);
      const bounds = line.getBounds();
      map.fitBounds(bounds, { padding: [24, 24] });
      const points = [bounds.getSouthWest(), bounds.getNorthEast()];
      L.circleMarker(points[0], { radius: 7, color: '#fff', weight: 3, fillColor: '#17483d', fillOpacity: 1 }).addTo(map).bindPopup(from);
      L.circleMarker(points[1], { radius: 7, color: '#fff', weight: 3, fillColor: '#078570', fillOpacity: 1 }).addTo(map).bindPopup(to);
      guardRef.current = wrapRef.current
        ? setupMapScrollGuard(L, map, wrapRef.current, { onLockChange: (state) => { if (active) setUnlocked(state); } })
        : null;
      window.setTimeout(() => map?.invalidateSize(), 0);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; guardRef.current?.cleanup?.(); guardRef.current = null; map?.remove(); };
  }, [route, from, to]);
  if (error) return <RouteSketch route={route} from={from} to={to}/>;
  if (!route?.geometry?.coordinates?.length) return <RouteSketch route={route} from={from} to={to}/>;
  return (
    <div className="stc-road-map-wrap">
      <div ref={wrapRef} className="ts-map-guard-wrap">
        <div ref={element} className="stc-road-map" role="img" aria-label={`OpenStreetMap road route from ${from} to ${to}`}/>
        {!unlocked ? (
          <button type="button" className="ts-map-lock-shield" onClick={() => guardRef.current?.unlock?.()} aria-label="Unlock road route map to zoom and drag">
            <span className="ts-map-lock-badge"><Unlock size={12} aria-hidden="true" /> Click map to zoom &amp; drag</span>
          </button>
        ) : (
          <button type="button" className="ts-map-unlock-bar" onClick={() => guardRef.current?.lock?.()}>
            <Lock size={12} aria-hidden="true" /> Lock map · Return to page scroll
          </button>
        )}
      </div>
      <small>OSRM route · © OpenStreetMap contributors</small>
    </div>
  );
}

const durationMinutes = (value) => {
  if (Number.isFinite(Number(value)) && String(value).trim()) return Number(value);
  const text = String(value || '').toLowerCase();
  const hours = text.match(/(\d+(?:\.\d+)?)\s*h/);
  const minutes = text.match(/(\d+(?:\.\d+)?)\s*m/);
  if (hours || minutes) return Number(hours?.[1] || 0) * 60 + Number(minutes?.[1] || 0);
  return null;
};

function Recommendation({ label, option, empty, detail }) {
  const parts = option?.title ? String(option.title).split(' ↔ ') : [];
  return <article className="stc-recommendation">
    <span>{label}</span>
    {option ? <>
      <b>{parts.length === 2 ? <>{parts[0]} <em className="stc-rec-arrow">↔</em> {parts[1]}</> : option.title}</b>
      <small>{detail(option)}</small>
    </> : <small>{empty}</small>}
  </article>;
}

const matchesBusType = (bus, filter) => {
  if (!filter || filter === 'Any type') return true;
  const type = String(bus?.busType || '').toLowerCase();
  const mapIds = String(bus?.busTypeMapID || '').split(',').map((id) => id.trim());
  const isNonAc = /non[-\s]*ac/i.test(type) || mapIds.includes('2');
  const isAc = !isNonAc && (/\bac\b|a\/c/i.test(type) || mapIds.includes('1'));
  const isSleeper = /sleeper/i.test(type) || mapIds.includes('4');
  const isSeater = /seater|semi[-\s]*sleeper|push[-\s]*back/i.test(type) || mapIds.includes('3');
  if (filter === 'AC Sleeper') return isAc && isSleeper;
  if (filter === 'Non-AC Sleeper') return isNonAc && isSleeper;
  if (filter === 'AC Seater') return isAc && isSeater;
  if (filter === 'Volvo / Premium AC') {
    return Boolean(bus?.isVolvo) || /volvo|scania|mercedes|bharat\s*benz|ve\s*ac|luxury|multi[-\s]*axle/i.test(type);
  }
  return type.includes(filter.toLowerCase().replace(' / ', ' '));
};

function BusResult({ bus, travellers, selected, onSelect, abhibusUrl, redbusUrl }) {
  const dep = bus.departureLabel || bus.departure || 'Departure unavailable';
  const arr = bus.arrivalLabel || bus.arrival || 'Arrival unavailable';
  const seatsLabel = bus.availableSeats == null
    ? 'Seats not reported'
    : bus.seatsCapacity
      ? `${bus.availableSeats} / ${bus.seatsCapacity} seats left`
      : `${bus.availableSeats} seats left`;
  const seatMeta = [
    ...(Array.isArray(bus.tags) ? bus.tags.slice(0, 2) : []),
    ...(bus.windowSeats > 0 ? [`${bus.windowSeats} Window`] : []),
  ];
  const bookAbhi = bus.bookingUrl || abhibusUrl;
  const bookRed = bus.redbusUrl || redbusUrl;

  return <article className={`stc-result-row stc-bus-card ${selected ? 'selected' : ''}`}>
    <div className="stc-result-primary">
      <div className="stc-bus-head">
        <b>{bus.operator}</b>
        {bus.isGovt && <span className="stc-bus-badge is-govt">Govt / RTC</span>}
        {Number.isFinite(Number(bus.rating)) && Number(bus.rating) > 0 && <span className="stc-bus-badge is-rating">★ {Number(bus.rating).toFixed(1)}</span>}
      </div>
      <small>{bus.busType || 'Bus service'}</small>
      <div className="stc-bus-meta">
        <span>{dep} → {arr}</span>
        <span>·</span>
        <span className="stc-bus-seats">{seatsLabel}</span>
        {seatMeta.map((tag, i) => <span className="stc-bus-tag" key={i}>{tag}</span>)}
      </div>
      {bus.viaPlaces && <small className="stc-bus-via">Via: {bus.viaPlaces}</small>}
    </div>
    <div className="stc-bus-stat"><small>Duration</small><b>{formatTravelDuration(bus.durationMinutes)}</b></div>
    <div className="stc-bus-stat">
      <small>Fare · {travellers} traveller{travellers === 1 ? '' : 's'}</small>
      <b>{Number.isFinite(bus.fare) && bus.fare > 0 ? money(bus.fare * travellers) : 'Not returned'}</b>
      {Number.isFinite(bus.originalFare) && bus.originalFare > bus.fare && <small className="stc-bus-strike">{money(bus.originalFare * travellers)}</small>}
    </div>
    <div className="stc-bus-actions">
      <button type="button" className={`stc-row-action stc-row-select-btn ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onSelect}>
        {selected ? <><Check size={15}/> Selected</> : 'Select bus'}
      </button>
      <div className="stc-bus-book-links">
        {bookAbhi && <a href={bookAbhi} target="_blank" rel="noreferrer">AbhiBus <ExternalLink size={11}/></a>}
        {bookRed && <a href={bookRed} target="_blank" rel="noreferrer">RedBus <ExternalLink size={11}/></a>}
      </div>
    </div>
  </article>;
}

function trainClassEntry(train, selectedClass) {
  const classes = Array.isArray(train?.classes) ? train.classes : [];
  if (!classes.length) return null;
  if (selectedClass && selectedClass !== 'ALL') {
    return classes.find((item) => String(item.class || item.code).toUpperCase() === selectedClass) || null;
  }
  const priced = classes.filter((item) => Number.isFinite(Number(item.fare)) && Number(item.fare) > 0);
  return priced.sort((a, b) => Number(a.fare) - Number(b.fare))[0] || classes[0];
}

function trainAvailabilityTone(text = '') {
  const value = String(text || '').toLowerCase();
  if (value.includes('avl') || value.includes('available') && !value.includes('not available')) return 'is-avl';
  if (value.includes('not available') || value.includes('regret')) return 'is-regret';
  if (value.includes('wl') || value.includes('rac')) return 'is-wl';
  return '';
}

function TrainResult({ train, travellers, selected, selectedClass, onSelect, onSelectClass, abhibusUrl, redbusUrl }) {
  const classes = Array.isArray(train.classes) ? train.classes : [];
  const inventory = trainClassEntry(train, selectedClass);
  const fare = Number(inventory?.fare);
  const hasFare = Number.isFinite(fare) && fare > 0;
  const activeClass = inventory?.class || selectedClass;
  const bookAbhi = train.bookingUrl || abhibusUrl;
  const bookRed = train.redbusUrl || redbusUrl;

  return <article className={`stc-result-row stc-train-card ${selected ? 'selected' : ''}`}>
    <div className="stc-result-primary">
      <div className="stc-bus-head">
        <b>{train.trainNumber ? `${train.trainNumber} · ` : ''}{train.trainName}</b>
        {train.hasPantry && <span className="stc-bus-badge is-govt">Pantry</span>}
        {Number.isFinite(Number(train.trainRating)) && Number(train.trainRating) > 0 && <span className="stc-bus-badge is-rating">★ {Number(train.trainRating).toFixed(1)}</span>}
      </div>
      <div className="stc-bus-meta">
        <span>{train.departure || '—'} {train.departureStation || ''} → {train.arrival || '—'} {train.arrivalStation || ''}</span>
        {train.distanceKm && <><span>·</span><span>{train.distanceKm} km</span></>}
      </div>
      {classes.length > 0 && <div className="stc-train-classes">
        {classes.map((cls) => {
          const code = String(cls.class || cls.code || '').toUpperCase();
          const cFare = Number(cls.fare);
          const avail = cls.availabilityText || cls.status || 'Check';
          const tone = trainAvailabilityTone(avail);
          const isActive = code === activeClass;
          return <button
            type="button"
            key={code}
            className={`stc-train-class-pill ${tone} ${isActive ? 'is-active' : ''}`}
            onClick={() => onSelectClass(code)}
          >
            <span className="stc-tcp-top"><b>{code}</b>{Number.isFinite(cFare) && cFare > 0 && <em>₹{Math.round(cFare).toLocaleString('en-IN')}</em>}</span>
            <small>{avail}</small>
          </button>;
        })}
      </div>}
    </div>
    <div className="stc-bus-stat"><small>Duration</small><b>{formatTravelDuration(durationMinutes(train.duration))}</b></div>
    <div className="stc-bus-stat">
      <small>{activeClass === 'ALL' ? 'Fare' : `${activeClass} fare`} · {travellers} traveller{travellers === 1 ? '' : 's'}</small>
      <b>{hasFare ? money(fare * travellers) : 'Not returned'}</b>
      {inventory?.availabilityText && <small>{inventory.availabilityText}</small>}
    </div>
    <div className="stc-bus-actions">
      <button type="button" className={`stc-row-action stc-row-select-btn ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onSelect}>
        {selected ? <><Check size={15}/> Selected</> : 'Select train'}
      </button>
      <div className="stc-bus-book-links">
        {bookAbhi && <a href={bookAbhi} target="_blank" rel="noreferrer">AbhiBus <ExternalLink size={11}/></a>}
        {bookRed && <a href={bookRed} target="_blank" rel="noreferrer">RedBus <ExternalLink size={11}/></a>}
      </div>
    </div>
  </article>;
}

function FlightResult({ flight, travellers, selected, onSelect, mmtUrl, cleartripUrl, googleUrl }) {
  const stopsLabel = flight.stops == null
    ? 'Stops not returned'
    : flight.stops === 0
      ? 'Nonstop'
      : `${flight.stops} stop${flight.stops === 1 ? '' : 's'}${flight.via ? ` · via ${flight.via}` : ''}`;
  const depInfo = [flight.departure || '—', flight.departureAirport].filter(Boolean).join(' ');
  const arrInfo = [flight.arrival || '—', flight.arrivalAirport].filter(Boolean).join(' ');
  const airlinePrefix = String(flight.flightNumber || '').split('-')[0] || '';
  const bookMmt = flight.bookingUrl || mmtUrl;
  const bookCleartrip = flight.cleartripUrl || cleartripUrl;
  const bookIndigo = /indigo/i.test(flight.airline || '') || airlinePrefix === '6E' ? flight.indigoUrl : '';
  const bookGoogle = flight.googleFlightsUrl || googleUrl;

  return <article className={`stc-result-row stc-flight-card ${selected ? 'selected' : ''}`}>
    <div className="stc-result-primary">
      <div className="stc-bus-head">
        {airlinePrefix && <span className="stc-bus-badge">{airlinePrefix}</span>}
        <b>{flight.airline}{flight.flightNumber ? ` · ${flight.flightNumber}` : ''}</b>
        {flight.stops === 0 && <span className="stc-bus-badge is-govt">Nonstop</span>}
        {flight.aircraft && <span className="stc-bus-tag">{flight.aircraft}</span>}
      </div>
      <div className="stc-bus-meta">
        <span>{depInfo} → {arrInfo}</span>
        <span>·</span>
        <span>{stopsLabel}</span>
      </div>
      {(flight.departureAirportName || flight.arrivalAirportName) && (
        <small className="stc-bus-via">{flight.departureAirportName || flight.departureAirport} → {flight.arrivalAirportName || flight.arrivalAirport}</small>
      )}
    </div>
    <div className="stc-bus-stat"><small>Duration</small><b>{formatTravelDuration(flight.durationMinutes)}</b></div>
    <div className="stc-bus-stat">
      <small>Fare · {travellers} traveller{travellers === 1 ? '' : 's'}</small>
      <b>{Number.isFinite(flight.price) && flight.price > 0 ? money(flight.price * travellers) : 'Not returned'}</b>
      {Number.isFinite(flight.price) && flight.price > 0 && travellers > 1 && <small>₹{Math.round(flight.price).toLocaleString('en-IN')} / person</small>}
      {flight.priceNote && <small>{flight.priceNote}</small>}
    </div>
    <div className="stc-bus-actions">
      <button type="button" className={`stc-row-action stc-row-select-btn ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onSelect}>
        {selected ? <><Check size={15}/> Selected</> : 'Select flight'}
      </button>
      <div className="stc-bus-book-links">
        {bookMmt && <a href={bookMmt} target="_blank" rel="noreferrer">MakeMyTrip <ExternalLink size={11}/></a>}
        {bookIndigo && <a href={bookIndigo} target="_blank" rel="noreferrer">IndiGo <ExternalLink size={11}/></a>}
        {bookCleartrip && <a href={bookCleartrip} target="_blank" rel="noreferrer">Cleartrip <ExternalLink size={11}/></a>}
        {bookGoogle && <a href={bookGoogle} target="_blank" rel="noreferrer">Google Flights <ExternalLink size={11}/></a>}
      </div>
    </div>
  </article>;
}

export default function TransportComparison({ trip }) {
  const selection = trip?.userSelection || {};
  const initial = readPreferences(trip);
  const [origin, setOrigin] = useState(() => initial.origin || cityValue(selection.origin));
  const [destination, setDestination] = useState(() => initial.destination || cityValue(selection.location));
  const [departureDate, setDepartureDate] = useState(() => normalizeCalendarDate(initial.departureDate || selection.startDate || getIndiaCalendarDate()));
  const [returnDate, setReturnDate] = useState(() => normalizeCalendarDate(initial.returnDate || addCalendarDays(selection.startDate || getIndiaCalendarDate(), Math.max(1, Number(selection.noOfDays || 2) - 1))));
  const [roundTrip, setRoundTrip] = useState(() => Boolean(initial.roundTrip));
  const [travellers, setTravellers] = useState(() => Number(initial.travellers) || travellerCount(selection.traveler));
  const [activeDirection, setActiveDirection] = useState('outbound');
  const [activeMode, setActiveMode] = useState('car');
  const [selectedModes, setSelectedModes] = useState(() => initial.selectedModes || { outbound: 'car', return: 'car' });
  const [selectedClasses, setSelectedClasses] = useState(() => initial.selectedClasses || { outbound: 'SL', return: 'SL' });
  const [selectedBus, setSelectedBus] = useState(() => initial.selectedBus || { outbound: '', return: '' });
  const [selectedTrain, setSelectedTrain] = useState(() => initial.selectedTrain || { outbound: '', return: '' });
  const [selectedFlight, setSelectedFlight] = useState(() => initial.selectedFlight || { outbound: '', return: '' });
  const [stationFrom, setStationFrom] = useState(() => initial.stationFrom || { name: '', code: '' });
  const [stationTo, setStationTo] = useState(() => initial.stationTo || { name: '', code: '' });
  const [vehicleType, setVehicleType] = useState(() => initial.vehicleType || 'petrol');
  const [efficiencies, setEfficiencies] = useState(() => initial.efficiencies || Object.fromEntries(Object.entries(VEHICLE_PROFILES).map(([key, profile]) => [key, String(profile.efficiency)])));
  const [manualPrices, setManualPrices] = useState(() => initial.manualPrices || {});
  const [extraCosts, setExtraCosts] = useState(() => initial.extraCosts || { outbound: '', return: '' });
  const [legResults, setLegResults] = useState({ outbound: null, return: null });
  const [routeChoices, setRouteChoices] = useState({ outbound: 0, return: 0 });
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [sort, setSort] = useState('recommended');
  const [busFilter, setBusFilter] = useState(() => initial.busFilter || 'Any type');
  const [showAllBuses, setShowAllBuses] = useState({ outbound: false, return: false });
  const [showAllTrains, setShowAllTrains] = useState({ outbound: false, return: false });
  const [showAllFlights, setShowAllFlights] = useState({ outbound: false, return: false });
  const [modePulse, setModePulse] = useState({ mode: '', tick: 0 });
  const { motionEnabled } = useTheme();
  const requestId = useRef(0);
  const tollRequestId = useRef(0);

  const corridor = useMemo(() => assessCorridorFeasibility(origin, destination), [origin, destination]);
  const feasibleModes = useMemo(() => MODES.filter((m) => corridor.feasibleModes.includes(m.id)), [corridor.feasibleModes]);

  useEffect(() => {
    const fallbackMode = corridor.feasibleModes[0] || 'flight';
    if (!corridor.feasibleModes.includes(activeMode)) {
      setActiveMode(fallbackMode);
    }
    setSelectedModes((prev) => {
      const nextOut = corridor.feasibleModes.includes(prev.outbound) ? prev.outbound : fallbackMode;
      const nextRet = corridor.feasibleModes.includes(prev.return) ? prev.return : fallbackMode;
      if (nextOut === prev.outbound && nextRet === prev.return) return prev;
      return { outbound: nextOut, return: nextRet };
    });
  }, [corridor.feasibleModes, activeMode]);

  useEffect(() => {
    if (!modePulse.mode || !motionEnabled) return undefined;
    const t = window.setTimeout(() => setModePulse((prev) => ({ ...prev, mode: '' })), 1300);
    return () => window.clearTimeout(t);
  }, [modePulse.mode, modePulse.tick, motionEnabled]);

  const triggerModeAnimation = (mode) => {
    if (!motionEnabled) return;
    setModePulse((prev) => ({ mode, tick: prev.tick + 1 }));
  };

  useEffect(() => {
    try { localStorage.setItem(preferenceKey(trip), JSON.stringify({ origin, destination, departureDate, returnDate, roundTrip, travellers, selectedModes, selectedClasses, busFilter, selectedBus, selectedTrain, selectedFlight, stationFrom, stationTo, vehicleType, efficiencies, manualPrices, extraCosts })); } catch { /* Local preferences are optional. */ }
  }, [trip?.id, origin, destination, departureDate, returnDate, roundTrip, travellers, selectedModes, selectedClasses, busFilter, selectedBus, selectedTrain, selectedFlight, stationFrom, stationTo, vehicleType, efficiencies, manualPrices, extraCosts]); // eslint-disable-line react-hooks/exhaustive-deps

  const directions = roundTrip ? ['outbound', 'return'] : ['outbound'];
  const legContext = (direction) => direction === 'outbound'
    ? { from: origin, to: destination, date: departureDate }
    : { from: destination, to: origin, date: returnDate };
  const context = legContext(activeDirection);
  const invalidateSearch = () => {
    requestId.current += 1;
    setLoading(false);
    setLegResults({ outbound: null, return: null });
    setRouteChoices({ outbound: 0, return: 0 });
    setShowAllBuses({ outbound: false, return: false });
    setShowAllTrains({ outbound: false, return: false });
    setShowAllFlights({ outbound: false, return: false });
  };

  const compare = async (event) => {
    event?.preventDefault?.();
    if (!origin?.label?.trim() || !destination?.label?.trim() || !departureDate || (roundTrip && (!returnDate || returnDate < departureDate))) {
      setSearchError('Add both cities and valid dates. Return date must be on or after departure.');
      return;
    }
    const thisRequest = ++requestId.current;
    setSearchError('');
    setLoading(true);
    setRouteChoices({ outbound: 0, return: 0 });
    setShowAllBuses({ outbound: false, return: false });
    setShowAllTrains({ outbound: false, return: false });
    setShowAllFlights({ outbound: false, return: false });
    const pairs = await Promise.all(directions.map(async (direction) => {
      const { from, to, date } = legContext(direction);
      const railFromValue = direction === 'outbound' ? stationFrom : stationTo;
      const railToValue = direction === 'outbound' ? stationTo : stationFrom;
      const trainFrom = railFromValue.code || railFromValue.name || from.label;
      const trainTo = railToValue.code || railToValue.name || to.label;
      const [roadResult, trainResult, busResult, flightResult, fuelResult] = await Promise.allSettled([
        corridor.flightOnly ? Promise.resolve({ available: false, reason: corridor.reason }) : getRoadRoute({ fromCoords: from.location, toCoords: to.location }),
        corridor.flightOnly ? Promise.resolve({ live: false, trains: [], error: corridor.reason }) : getLiveTrains({ from: trainFrom, to: trainTo, date, trainClass: selectedClasses[direction] }),
        corridor.flightOnly ? Promise.resolve({ available: false, buses: [], reason: corridor.reason }) : searchBuses({ origin: cityName(from), destination: cityName(to), date, busType: busFilter }),
        searchFlights({ origin: cityName(from), destination: cityName(to), date, returnDate: roundTrip ? (direction === 'outbound' ? returnDate : departureDate) : '' }),
        corridor.flightOnly ? Promise.resolve(null) : getFuelPrices(from.label || cityName(from), { location: from.location })
      ]);
      const road = roadResult.status === 'fulfilled' ? roadResult.value : { available: false, reason: roadResult.reason?.message || 'Road route unavailable.' };
      const routes = road?.routes || [];
      const tolls = await Promise.all(routes.map(async (route) => {
        if (!route?.geometry?.coordinates?.length || route.geometry.coordinates.length < 2) return { available: false, complete: false, plazas: [], total: null, reason: 'Route geometry is unavailable.' };
        try { return await getTollQuote({ coordinates: route.geometry.coordinates }, vehicleType); }
        catch (error) { return { available: false, complete: false, plazas: [], total: null, reason: error.message }; }
      }));
      return [direction, {
        road,
        trains: trainResult.status === 'fulfilled' ? trainResult.value.trains || [] : [],
        railSource: trainResult.status === 'fulfilled' ? trainResult.value.source || '' : '',
        railError: trainResult.status === 'fulfilled' ? trainResult.value.error || '' : trainResult.reason?.message || 'Train search unavailable.',
        railAbhiUrl: trainResult.status === 'fulfilled' ? trainResult.value.bookingUrl || '' : '',
        railRedUrl: trainResult.status === 'fulfilled' ? trainResult.value.redbusUrl || '' : '',
        buses: busResult.status === 'fulfilled' ? busResult.value.buses || [] : [],
        busAvailable: busResult.status === 'fulfilled' && busResult.value.available === true,
        busReason: busResult.status === 'fulfilled' ? busResult.value.reason || '' : busResult.reason?.message || 'Bus inventory unavailable.',
        busSource: busResult.status === 'fulfilled' ? busResult.value.provider || '' : '',
        busAbhiUrl: busResult.status === 'fulfilled' ? busResult.value.abhibusSearchUrl || '' : '',
        busRedUrl: busResult.status === 'fulfilled' ? busResult.value.redbusSearchUrl || '' : '',
        flights: flightResult.status === 'fulfilled' ? flightResult.value.flights || [] : [],
        flightAvailable: flightResult.status === 'fulfilled' && flightResult.value.available === true,
        flightReason: flightResult.status === 'fulfilled' ? flightResult.value.reason || '' : flightResult.reason?.message || 'Flight search unavailable.',
        flightSource: flightResult.status === 'fulfilled' ? flightResult.value.source || '' : '',
        flightMmtUrl: flightResult.status === 'fulfilled' ? flightResult.value.bookingUrl || '' : '',
        flightCleartripUrl: flightResult.status === 'fulfilled' ? flightResult.value.cleartripUrl || '' : '',
        flightGoogleUrl: flightResult.status === 'fulfilled' ? flightResult.value.googleFlightsUrl || '' : '',
        flightSkyscannerUrl: flightResult.status === 'fulfilled' ? flightResult.value.skyscannerUrl || '' : '',
        fuel: fuelResult.status === 'fulfilled' ? fuelResult.value : { available: false, prices: {}, reason: fuelResult.reason?.message || 'Fuel price lookup failed.' },
        tolls,
        tollVehicleType: vehicleType,
        date,
        from: cityName(from), to: cityName(to),
        updatedAt: Date.now()
      }];
    }));
    if (requestId.current !== thisRequest) return;
    setLegResults((previous) => ({ ...previous, ...Object.fromEntries(pairs) }));
    setLoading(false);
  };

  useEffect(() => {
    const request = ++tollRequestId.current;
    const pending = Object.entries(legResults).filter(([, result]) => result && result.tollVehicleType !== vehicleType);
    if (!pending.length) return undefined;
    let active = true;
    Promise.all(pending.map(async ([direction, result]) => {
      const routes = result.road?.routes || [];
      const tolls = await Promise.all(routes.map(async (route) => {
        if (!route?.geometry?.coordinates || route.geometry.coordinates.length < 2) return { available: false, complete: false, plazas: [], total: null, reason: 'Route geometry is unavailable.' };
        try { return await getTollQuote({ coordinates: route.geometry.coordinates }, vehicleType); }
        catch (error) { return { available: false, complete: false, plazas: [], total: null, reason: error.message }; }
      }));
      return [direction, tolls];
    })).then((results) => {
      if (!active || request !== tollRequestId.current) return;
      setLegResults((previous) => Object.fromEntries(Object.entries(previous).map(([direction, result]) => [
        direction,
        result && results.some(([pendingDirection]) => pendingDirection === direction)
          ? { ...result, tolls: results.find(([pendingDirection]) => pendingDirection === direction)[1], tollVehicleType: vehicleType }
          : result
      ])));
    });
    return () => { active = false; };
  }, [vehicleType, legResults]);

  const carEconomics = (direction) => {
    const result = legResults[direction];
    const route = routeData(result, routeChoices[direction]);
    const km = Number(route?.distance) / 1000;
    const autoPrice = fuelPriceForVehicle(result?.fuel, vehicleType);
    const override = Number(manualPrices[cityName(legContext(direction).from)]);
    const hasManualOverride = Number.isFinite(override) && override > 0;
    const price = hasManualOverride ? override : Number(autoPrice?.amount) || 0;
    const fuel = estimateVehicleCost({ distanceKm: km, vehicleType, efficiency: efficiencies[vehicleType], energyPrice: price, travellers });
    const extra = Number(extraCosts[direction]) || 0;
    const toll = result?.tolls?.[routeChoices[direction]] || { available: false, complete: false, plazas: [], total: null, reason: 'Toll rates were not returned for this route.' };
    const hasTollPrice = Boolean(toll?.complete && Number.isFinite(Number(toll?.total)));
    const tollAmount = hasTollPrice ? Number(toll.total) : 0;
    const total = fuel ? fuel.totalCost + extra + tollAmount : null;
    return {
      route, km, durationMinutes: Number(route?.duration) / 60, fuel, fuelPrice: price || null,
      fuelSource: hasManualOverride ? 'Manual estimate' : autoPrice ? result?.fuel?.source || 'Configured price source' : '',
      toll, extra, total,
      hasTollPrice,
      costComplete: Boolean(fuel && price > 0),
      costIsEstimate: Boolean(fuel),
      perTraveller: fuel ? (fuel.totalCost + extra + tollAmount) / travellers : null
    };
  };

  const modeOption = (direction, mode) => {
    const result = legResults[direction];
    if (!result) return null;
    if (mode === 'car') {
      const cost = carEconomics(direction);
      return cost.route ? { id: `${direction}-car`, mode, title: 'Private Car', durationMinutes: cost.durationMinutes, effectiveMinutes: cost.durationMinutes, transfers: 0, totalCost: cost.total, complete: cost.costComplete, estimated: true, fuelCost: cost.fuel?.totalCost ?? null, tollCost: cost.hasTollPrice ? Number(cost.toll.total) : null } : null;
    }
    if (mode === 'bus') {
      const buses = Array.isArray(result.buses) ? result.buses : [];
      const bus = buses.find((item) => item.id === selectedBus[direction])
        || buses.find((item) => Number.isFinite(Number(item.fare)) && Number(item.fare) > 0)
        || buses[0];
      const fare = Number(bus?.fare);
      const hasFare = Number.isFinite(fare) && fare > 0;
      return bus ? { id: `${direction}-bus-${bus.id}`, mode, title: bus.operator, durationMinutes: bus.durationMinutes, effectiveMinutes: Number.isFinite(bus.durationMinutes) ? bus.durationMinutes + 30 : null, transfers: 0, totalCost: hasFare ? fare * travellers : null, complete: hasFare, estimated: false } : null;
    }
    if (mode === 'train') {
      const trains = Array.isArray(result.trains) ? result.trains : [];
      const train = trains.find((item) => String(item.id || item.trainNumber) === selectedTrain[direction])
        || trains.find((item) => {
          const fare = Number(trainClassEntry(item, selectedClasses[direction])?.fare);
          return Number.isFinite(fare) && fare > 0;
        })
        || trains[0];
      if (!train) return null;
      const entry = trainClassEntry(train, selectedClasses[direction]);
      const fare = Number(entry?.fare);
      const hasFare = Number.isFinite(fare) && fare > 0;
      const duration = durationMinutes(train.duration);
      return { id: `${direction}-train-${train.trainNumber || train.id}`, mode, title: train.trainName, durationMinutes: Number.isFinite(duration) ? duration : null, effectiveMinutes: Number.isFinite(duration) ? duration + 45 : null, transfers: 0, totalCost: hasFare ? fare * travellers : null, complete: hasFare, estimated: false };
    }
    const flights = Array.isArray(result.flights) ? result.flights : [];
    const flight = flights.find((item) => item.id === selectedFlight[direction])
      || flights.find((item) => Number.isFinite(Number(item.price)) && Number(item.price) > 0)
      || flights[0];
    const stops = Number.isFinite(flight?.stops) ? flight.stops : 0;
    const price = Number(flight?.price);
    const hasPrice = Number.isFinite(price) && price > 0;
    return flight ? { id: `${direction}-flight-${flight.id}`, mode, title: `${flight.airline} ${flight.flightNumber}`, durationMinutes: flight.durationMinutes, effectiveMinutes: Number.isFinite(flight.durationMinutes) ? flight.durationMinutes + 120 + stops * 90 : null, transfers: stops, totalCost: hasPrice ? price * travellers : null, complete: hasPrice, estimated: false } : null;
  };

  const ranked = useMemo(() => {
    if (!legResults.outbound) return null;
    const outboundOptions = feasibleModes.map(({ id }) => modeOption('outbound', id)).filter(Boolean);
    const combinations = [];
    if (roundTrip) {
      if (!legResults.return) return null;
      const returnOptions = feasibleModes.map(({ id }) => modeOption('return', id)).filter(Boolean);
      outboundOptions.forEach((out) => returnOptions.forEach((back) => {
        const tripCost = calculateRoundTripCost({ totalCost: out.totalCost, costComplete: out.complete, durationMinutes: out.durationMinutes, tollCost: out.tollCost, fuelCost: out.fuelCost }, { totalCost: back.totalCost, costComplete: back.complete, durationMinutes: back.durationMinutes, tollCost: back.tollCost, fuelCost: back.fuelCost });
        combinations.push({
          id: `${out.mode}-${back.mode}`,
          title: `${modeMeta(out.mode).title} Outbound ↔ ${modeMeta(back.mode).title} Return`,
          totalCost: tripCost.total,
          durationMinutes: tripCost.durationMinutes,
          effectiveMinutes: Number.isFinite(out.effectiveMinutes) && Number.isFinite(back.effectiveMinutes) ? out.effectiveMinutes + back.effectiveMinutes : null,
          transfers: (out.transfers || 0) + (back.transfers || 0),
          complete: tripCost.complete,
          estimated: out.estimated || back.estimated,
          out,
          back
        });
      }));
    } else {
      outboundOptions.forEach((option) => combinations.push({ ...option, out: option }));
    }
    return rankCompleteRoundTrips(combinations);
  // modeOption reads selected option state intentionally; this memo follows it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legResults, roundTrip, selectedBus, selectedTrain, selectedFlight, selectedClasses, travellers, vehicleType, efficiencies, manualPrices, extraCosts]);

  const currentResult = legResults[activeDirection];
  const currentRoute = routeData(currentResult, routeChoices[activeDirection]);
  const currentCar = carEconomics(activeDirection);
  const activeTrainClass = selectedClasses[activeDirection];
  const currentTrains = (currentResult?.trains || [])
    .filter((train) => !activeTrainClass || activeTrainClass === 'ALL' || (train.classes || []).some((cls) => String(cls.class || cls.code).toUpperCase() === activeTrainClass))
    .slice()
    .sort((a, b) => sort === 'price'
      ? (Number(trainClassEntry(a, activeTrainClass)?.fare) || Infinity) - (Number(trainClassEntry(b, activeTrainClass)?.fare) || Infinity)
      : sort === 'departure' ? String(a.departure || '99:99').localeCompare(String(b.departure || '99:99')) : (durationMinutes(a.duration) ?? Infinity) - (durationMinutes(b.duration) ?? Infinity));
  const currentBuses = (currentResult?.buses || []).filter((bus) => matchesBusType(bus, busFilter)).sort((a, b) => sort === 'price' ? (a.fare ?? Infinity) - (b.fare ?? Infinity) : sort === 'departure' ? String(a.departure || '99:99').localeCompare(String(b.departure || '99:99')) : (a.durationMinutes ?? Infinity) - (b.durationMinutes ?? Infinity));
  const currentFlights = (currentResult?.flights || []).slice().sort((a, b) => sort === 'price' ? (a.price ?? Infinity) - (b.price ?? Infinity) : sort === 'departure' ? String(a.departure || '99:99').localeCompare(String(b.departure || '99:99')) : (a.durationMinutes ?? Infinity) - (b.durationMinutes ?? Infinity));
  const selectedLegs = directions.map((direction) => ({
    direction,
    label: DIRECTION_NAMES[direction],
    modeTitle: modeMeta(selectedModes[direction]).title,
    option: modeOption(direction, selectedModes[direction]),
  }));
  const incompleteLegs = selectedLegs.filter(
    (leg) => !leg.option || !Number.isFinite(leg.option.totalCost) || leg.option.totalCost <= 0,
  );
  const selectedJourneyTotal =
    incompleteLegs.length === 0
      ? selectedLegs.reduce((sum, leg) => sum + leg.option.totalCost, 0)
      : null;
  const hasCarLeg = selectedLegs.some((leg) => leg.option?.mode === 'car');
  const carTollsMissing = selectedLegs.some(
    (leg) => leg.option?.mode === 'car' && leg.option?.tollCost == null,
  );
  const journeyTotalNote =
    incompleteLegs.length > 0
      ? `Missing price: ${incompleteLegs.map((leg) => `${leg.label} ${leg.modeTitle}`).join(' & ')}`
      : hasCarLeg
        ? carTollsMissing
          ? 'Includes fuel estimate · Toll rates unavailable'
          : 'Includes fuel & toll estimates'
        : 'Based on returned provider prices';
  const datesForSearch = roundTrip ? `${formatIndiaCalendarDate(departureDate)} – ${formatIndiaCalendarDate(returnDate)}` : formatIndiaCalendarDate(departureDate);
  const setMode = (direction, mode) => {
    setSelectedModes((value) => ({ ...value, [direction]: mode }));
    triggerModeAnimation(mode);
  };
  const setCity = (side, value) => {
    const setter = side === 'origin' ? setOrigin : setDestination;
    setter(value);
    invalidateSearch();
  };

  const externalUrls = (direction) => {
    const { from, to, date } = legContext(direction);
    return {
      rail: railBookingUrl(from.label, to.label, date, selectedClasses[direction]),
      bus: buildProviderSearchUrl('bus', from.label, to.label, date, busFilter),
      flight: buildProviderSearchUrl('flight', from.label, to.label, date)
    };
  };

  return <section className="section-block transport-section smart-comparison-section stc-section" aria-labelledby="stc-title">
    <div className="section-title"><div><div className="section-kicker">SMART TRANSPORT</div><h2 id="stc-title">Smart Travel Comparison</h2><p className="comparison-tagline">Compare complete journeys using provider data, route estimates, and clearly labeled gaps.</p></div></div>

    <div className="stc-trip-form-shell">
      <form className="stc-trip-form" onSubmit={compare}>
        <div className="stc-trip-kind" role="group" aria-label="Journey type">
          <button type="button" aria-pressed={!roundTrip} className={!roundTrip ? 'active' : ''} onClick={() => { if (roundTrip) invalidateSearch(); setRoundTrip(false); }}>One way</button>
          <button type="button" aria-pressed={roundTrip} className={roundTrip ? 'active' : ''} onClick={() => { if (!roundTrip) invalidateSearch(); setRoundTrip(true); }}>Round trip</button>
        </div>
        <div className={`stc-form-grid ${roundTrip ? 'is-round-trip' : 'is-one-way'}`}>
          <div className="stc-form-field"><label htmlFor="stc-origin">Origin city</label><GoogleAddressAutocomplete inputId="stc-origin" value={origin} placeholder="Search origin city" onQueryChange={(value) => setCity('origin', typedPlace(value))} onChange={(value) => setCity('origin', value)}/></div>
          <button type="button" className="stc-swap-button" aria-label="Swap origin and destination" onClick={() => { setOrigin(destination); setDestination(origin); invalidateSearch(); }}><ArrowDownUp size={16}/></button>
          <div className="stc-form-field"><label htmlFor="stc-destination">Destination city</label><GoogleAddressAutocomplete inputId="stc-destination" value={destination} placeholder="Search destination city" onQueryChange={(value) => setCity('destination', typedPlace(value))} onChange={(value) => setCity('destination', value)}/></div>
          <div className="stc-form-field"><label htmlFor="stc-departure">Departure date</label><span className="stc-input-icon"><CalendarDays size={16}/><input id="stc-departure" type="date" value={departureDate} min={getIndiaCalendarDate()} onChange={(event) => { setDepartureDate(event.target.value); if (returnDate < event.target.value) setReturnDate(event.target.value); invalidateSearch(); }}/></span></div>
          {roundTrip && <div className="stc-form-field"><label htmlFor="stc-return">Return date</label><span className="stc-input-icon"><CalendarDays size={16}/><input id="stc-return" type="date" value={returnDate} min={departureDate} onChange={(event) => { setReturnDate(event.target.value); invalidateSearch(); }}/></span></div>}
          <div className="stc-form-field stc-travellers-field"><label htmlFor="stc-travellers">Travellers</label><span className="stc-input-icon"><Users size={16}/><input id="stc-travellers" type="number" min="1" max="20" value={travellers} onChange={(event) => setTravellers(Math.max(1, Math.min(20, Number(event.target.value) || 1)))}/></span></div>
          <button className="primary-btn stc-compare-button" type="submit" disabled={loading || !origin?.label?.trim() || !destination?.label?.trim()}>{loading ? <><RefreshCw size={16} className="spin"/> Checking each direction…</> : <><ArrowLeftRight size={16}/> Compare selected journey</>}</button>
        </div>
      </form>
      <p className="stc-form-note">Saved trip cities, dates, and traveller count are prefilled. Outbound and return searches run separately and can use different transport modes.</p>
      {searchError && <p className="stc-error" role="alert">{searchError}</p>}
    </div>

    {loading && <div className="stc-loading" role="status" aria-live="polite"><span/><span/><span/><p>Checking road routes and each available transport provider independently…</p></div>}

    {legResults.outbound && <>
      <div className="stc-results-head"><div><span className="section-kicker"><Route size={13}/> ROUTE RESULTS</span><h3>{origin.label} <b>↔</b> {destination.label}</h3><p>{datesForSearch} · {travellers} traveller{travellers === 1 ? '' : 's'} · {roundTrip ? 'Outbound and return results are independent' : 'One-way journey'}</p></div><button type="button" className="small-btn" onClick={compare} disabled={loading}><RefreshCw size={13}/> Refresh searches</button></div>

      <div className="stc-recommendations" aria-label="Journey comparisons">
        <Recommendation label="Cheapest complete fare" option={ranked?.cheapest} empty="No two modes returned complete comparable fares and toll coverage yet." detail={(option) => `${money(option.totalCost)} ${option.estimated ? 'estimated' : 'returned'}`}/>
        <Recommendation label="Fastest returned journey" option={ranked?.fastest} empty="Need duration data from at least two modes to compare." detail={(option) => formatTravelDuration(option.durationMinutes)}/>
        <Recommendation label="Best overall value" option={ranked?.bestValue} empty="Needs at least two complete prices and journey durations." detail={(option) => `Balanced price and duration · ${money(option.totalCost)}`}/>
        <Recommendation label="Most convenient" option={ranked?.mostConvenient} empty="Need duration data from at least two modes to rank convenience." detail={(option) => `${option.transfers ? `${option.transfers} stop${option.transfers === 1 ? '' : 's'}` : 'Direct'} · ~${formatTravelDuration(option.effectiveMinutes ?? option.durationMinutes)} door-to-door`}/>
      </div>

      <section className="stc-journey-overview" aria-label="Selected journey overview">
        <div className="stc-journey-overview-head">
          <div><span className="section-kicker"><Check size={13}/> YOUR JOURNEY</span><h3>{roundTrip ? 'Round trip' : 'One-way journey'}</h3><p>{origin.label} {roundTrip ? '↔' : '→'} {destination.label} · {travellers} traveller{travellers === 1 ? '' : 's'}</p></div>
          <div className="stc-journey-total"><small>Combined {roundTrip ? 'round-trip' : 'journey'} cost</small><b>{selectedJourneyTotal == null ? 'Price incomplete' : money(selectedJourneyTotal)}</b><span>{journeyTotalNote}</span></div>
        </div>
        <div className="stc-journey-legs">
          {directions.map((direction) => {
            const leg = legContext(direction);
            const option = modeOption(direction, selectedModes[direction]);
            const ModeIcon = modeMeta(selectedModes[direction]).Icon;
            return <article className={`stc-journey-leg ${activeDirection === direction ? 'active' : ''}`} key={direction}>
              <button type="button" className="stc-journey-leg-route" aria-pressed={activeDirection === direction} onClick={() => setActiveDirection(direction)}>
                <span className="stc-journey-leg-label">{DIRECTION_NAMES[direction]}</span>
                <span className="stc-journey-leg-cities">{cityName(leg.from)} <span>→</span> {cityName(leg.to)}</span>
                <small><CalendarDays size={12}/> {formatIndiaCalendarDate(leg.date)}</small>
              </button>
              <div className="stc-journey-leg-choice">
                <label htmlFor={`stc-mode-${direction}`}>Transport</label>
                <div className="stc-journey-mode-select"><ModeIcon size={16}/><select id={`stc-mode-${direction}`} value={selectedModes[direction]} onChange={(event) => setMode(direction, event.target.value)}>{feasibleModes.map((mode) => <option key={mode.id} value={mode.id}>{mode.title}</option>)}</select></div>
                <small>{option?.totalCost != null ? `${option.estimated ? 'Estimated ' : ''}${money(option.totalCost)}` : 'Price unavailable'} · {option?.durationMinutes ? formatTravelDuration(option.durationMinutes) : 'Duration unavailable'}</small>
              </div>
            </article>;
          })}
        </div>
      </section>

      {corridor.flightOnly && <div className="ts-corridor-advisory" role="note">
        <Plane size={16} aria-hidden="true"/>
        <div><b>{corridor.summary}</b><span>{corridor.reason} Local destination metro, rail, and cab stops remain available inside Route View and Travel Guide.</span></div>
      </div>}

      <div className="stc-mode-tabs" role="tablist" aria-label="Transport details">
        {feasibleModes.map(({ id, title, Icon }) => <button type="button" role="tab" aria-selected={activeMode === id} aria-controls={`stc-panel-${id}`} className={activeMode === id ? 'active' : ''} key={id} onClick={() => { setActiveMode(id); triggerModeAnimation(id); }}><Icon size={17}/><span>{title}</span><small>{modeMeta(id).subtitle}</small></button>)}
      </div>

      <TransportModeAnimation key={`${activeMode}-${modePulse.tick}`} mode={activeMode} directionLabel={DIRECTION_NAMES[activeDirection]} />

      <div id={`stc-panel-${activeMode}`} className="stc-mode-panel" role="tabpanel" aria-label={`${modeMeta(activeMode).title} details for ${DIRECTION_NAMES[activeDirection].toLowerCase()}`}>
        <div className="stc-mode-panel-head"><div><span className="section-kicker">{DIRECTION_NAMES[activeDirection].toUpperCase()} · {formatIndiaCalendarDate(context.date)}</span><h3>{modeMeta(activeMode).title}</h3><p>{context.from.label} <b>→</b> {context.to.label} · {travellers} traveller{travellers === 1 ? '' : 's'}</p></div><span className="stc-source-stamp">{currentResult ? `Updated ${new Date(currentResult.updatedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })} IST` : 'Not searched yet'}</span></div>

        {activeMode === 'car' && <div className="stc-car-content">
          {currentResult ? <>
            <div className="stc-metrics-grid"><Metric label="Road distance" value={currentCar.km ? `${currentCar.km.toLocaleString(undefined, { maximumFractionDigits: 1 })} km` : 'Unavailable'} note="OSRM route estimate"/><Metric label="Driving duration" value={formatTravelDuration(currentCar.durationMinutes)} note="Excludes stops and traffic changes"/><Metric label="Fuel / energy estimate" value={currentCar.fuel ? money(currentCar.fuel.totalCost) : 'Needs price'} note={currentCar.fuelSource || 'Verified local price unavailable'}/><Metric label="Toll rates" value={currentCar.toll?.complete ? money(currentCar.toll.total) : 'Unavailable'} note={currentCar.toll?.complete ? 'Complete provider coverage' : 'Missing data is not counted as ₹0'}/></div>
            <RoadRouteMap route={currentRoute} from={cityName(context.from)} to={cityName(context.to)}/>
            <div className="stc-route-details"><div><b>Major route locations</b><span>{currentRoute?.legs?.[0]?.steps?.map((step) => step.name).filter((name, index, list) => name && name !== list[index - 1]).slice(0, 10).join(' · ') || 'Detailed road names were not returned by the routing provider.'}</span></div>{(currentResult?.road?.routes?.length || 0) > 1 && <label className="stc-route-variant">Route<select value={routeChoices[activeDirection]} onChange={(event) => setRouteChoices((value) => ({ ...value, [activeDirection]: Number(event.target.value) }))}>{currentResult.road.routes.map((route, index) => <option key={index} value={index}>Option {index + 1} · {(Number(route.distance) / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} km · {formatTravelDuration(Number(route.duration) / 60)}</option>)}</select></label>}<a className="small-btn" href={`https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(`${context.from.location?.lat || ''},${context.from.location?.lng || ''};${context.to.location?.lat || ''},${context.to.location?.lng || ''}`)}`} target="_blank" rel="noreferrer"><Route size={13}/> Open route map <ExternalLink size={12}/></a></div>
          </> : <div className="stc-empty">Search this journey to request the road route from OSRM. City autocomplete must return coordinates for road routing.</div>}
          <div className="stc-car-controls">
            <div><span className="section-kicker"><Fuel size={13}/> VEHICLE AND RUNNING COST</span><p>Editable default efficiency profiles. Fuel and toll totals stay labeled as estimates or incomplete until a provider verifies them.</p></div>
            <div className="stc-car-fields">
              <label>Vehicle<select value={vehicleType} onChange={(event) => setVehicleType(event.target.value)}><option value="petrol">Petrol car</option><option value="diesel">Diesel car</option><option value="cng">CNG car</option><option value="electric">Electric car</option></select></label>
              <label>Efficiency ({VEHICLE_PROFILES[vehicleType].unit})<input type="number" min="0.1" step="any" value={efficiencies[vehicleType]} onChange={(event) => setEfficiencies((values) => ({ ...values, [vehicleType]: event.target.value }))}/></label>
            </div>
            <section className="stc-fuel-lookup" aria-label="Automatic fuel prices">
              <div className="stc-fuel-lookup-head"><div><span className="stc-fuel-lookup-title"><Fuel size={13}/> AUTOMATIC FUEL PRICES</span><b>{currentResult?.fuel?.available ? (currentResult.fuel.city || cityName(context.from)) : cityName(context.from)}</b></div><span className={`stc-fuel-status ${currentResult?.fuel?.available ? 'is-live' : 'is-pending'}`}>{currentResult?.fuel?.available ? 'Source verified' : 'Price lookup status'}</span></div>
              {currentResult?.fuel?.available ? <>
                <div className="stc-fuel-price-grid">{[['Petrol','petrol','per litre'],['Diesel','diesel','per litre'],['CNG','cng','per kg']].map(([label,key,unit]) => { const amt = Number(currentResult.fuel.prices?.[key]?.amount); return <div className="stc-fuel-price-card" key={key}><span>{label}</span><b>{Number.isFinite(amt) && amt > 0 ? `₹${amt.toFixed(2)}` : 'Unavailable'}</b><small>{unit}</small></div>; })}</div>
                <div className="stc-fuel-lookup-foot"><span>Source: {currentResult.fuel.source} · Updated {currentResult.fuel.updatedAt ? new Date(currentResult.fuel.updatedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST' : 'date unavailable'}{currentResult.fuel.reason ? ` · ${currentResult.fuel.reason}` : ''}</span><a href={currentResult.fuel.sourceUrl} target="_blank" rel="noreferrer">View source ↗</a></div>
              </> : <div className="stc-fuel-unavailable">{currentResult?.fuel?.reason || 'Fuel prices are checked automatically when comparing this route.'}</div>}
            </section>
            <details className="stc-advanced"><summary>Advanced: manual fuel price override</summary><label>Price ({VEHICLE_PROFILES[vehicleType].priceUnit}) for {cityName(context.from)}<input type="number" min="0.01" step="any" value={manualPrices[cityName(context.from)] || ''} onChange={(event) => setManualPrices((prices) => ({ ...prices, [cityName(context.from)]: event.target.value }))} placeholder="Optional; enter a price you have verified"/></label><small>A manual value is an estimate and is excluded from verified fare rankings.</small></details>
            <details className="stc-advanced"><summary>Additional costs</summary><label>Parking or other cost for this direction (₹)<input type="number" min="0" step="any" value={extraCosts[activeDirection]} onChange={(event) => setExtraCosts((costs) => ({ ...costs, [activeDirection]: event.target.value }))} placeholder="Optional"/></label></details>
            <div className="stc-cost-breakdown"><b>Cost breakdown · {DIRECTION_NAMES[activeDirection]}</b><span>Fuel / energy <strong>{currentCar.fuel ? `~${money(currentCar.fuel.totalCost)}` : 'Not calculated'}</strong></span><span>Tolls <strong>{currentCar.toll?.complete ? money(currentCar.toll.total) : currentCar.toll?.reason || 'Unavailable; verify route charges'}</strong></span><span>Additional selected cost <strong>{money(currentCar.extra)}</strong></span><span className="total">Car cost shown <strong>{currentCar.total != null ? `~${money(currentCar.total)}${currentCar.toll?.complete ? '' : ' + tolls unknown'}` : 'Unavailable'}</strong></span></div>
            <div className="stc-toll-list"><b>Toll plazas · {vehicleType} vehicle</b>{currentCar.toll?.plazas?.length ? currentCar.toll.plazas.map((plaza, index) => <span key={`${plaza.name}-${index}`}>{plaza.name}<strong>{plaza.charge == null ? 'Rate unavailable' : money(plaza.charge)}</strong></span>) : <small>{currentCar.toll?.reason || 'No verified toll provider is configured. Toll cost is not assumed to be zero.'}</small>}</div>
          </div>
          <p className="stc-data-note">Fuel equation: {vehicleType === 'electric' ? '(distance × kWh/100 km ÷ 100) × verified price/kWh' : vehicleType === 'cng' ? '(distance ÷ km/kg) × verified price/kg' : '(distance ÷ km/l) × verified price/litre'}. TripSphere uses OSRM distance and duration; fuel is an estimate, and no toll amount is invented.</p>
        </div>}

        {activeMode === 'bus' && <div className="stc-provider-content">
          <div className="stc-provider-intro"><div><span className="section-kicker">BUS INVENTORY</span><h4>{currentResult?.busAvailable ? `${currentBuses.length} of ${currentResult.buses.length} ${currentResult.busSource || 'AbhiBus'} bus(es)` : 'Live inventory status'}</h4><p>{currentResult?.busAvailable ? (currentResult.buses.length ? `Showing live buses from ${currentResult.busSource || 'AbhiBus'}. Select a bus to include its fare in your journey comparison, or book on AbhiBus / RedBus.` : currentResult.busReason || 'No buses returned for this route and date.') : currentResult?.busReason || 'Search to check live bus inventory.'}</p></div><label>Bus type<select value={busFilter} onChange={(event) => setBusFilter(event.target.value)}>{BUS_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label></div>
          {currentBuses.length ? <><label className="stc-sort-control">Sort<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="recommended">Recommended</option><option value="price">Fare</option><option value="duration">Duration</option><option value="departure">Departure time</option></select></label><div className="stc-result-list">{(showAllBuses[activeDirection] ? currentBuses : currentBuses.slice(0, 15)).map((bus) => <BusResult key={bus.id} bus={bus} travellers={travellers} selected={selectedBus[activeDirection] === bus.id} onSelect={() => { setSelectedBus((value) => ({ ...value, [activeDirection]: bus.id })); setMode(activeDirection, 'bus'); }} abhibusUrl={currentResult?.busAbhiUrl} redbusUrl={currentResult?.busRedUrl || externalUrls(activeDirection).bus}/>)}</div>{currentBuses.length > 15 && <div className="stc-view-more-wrap"><button type="button" className="small-btn stc-view-more-btn" onClick={() => setShowAllBuses((v) => ({ ...v, [activeDirection]: !v[activeDirection] }))}>{showAllBuses[activeDirection] ? 'Show top 15 buses' : `View all ${currentBuses.length} buses (+${currentBuses.length - 15} more)`}</button></div>}</> : <div className="stc-provider-empty"><BusFront size={22}/><b>{currentResult?.buses?.length ? `No buses match "${busFilter}"` : 'No buses returned for this route and date'}</b><span>{currentResult?.buses?.length ? 'Try switching Bus type to "Any type" to view all available buses.' : currentResult?.busReason || 'Try checking AbhiBus or RedBus directly below.'}</span></div>}
          <div className="stc-fallback-row"><span>Select any bus above to compare its fare against Car, Train, and Flight. Final seat selection and booking happen on AbhiBus or RedBus.</span><div className="stc-bus-book-links"><a className="small-btn" href={currentResult?.busAbhiUrl || 'https://www.abhibus.com/'} target="_blank" rel="noreferrer">Book on AbhiBus <ExternalLink size={13}/></a><a className="small-btn" href={currentResult?.busRedUrl || externalUrls(activeDirection).bus} target="_blank" rel="noreferrer">Book on RedBus <ExternalLink size={13}/></a></div></div>
        </div>}

        {activeMode === 'train' && <div className="stc-provider-content">
          <div className="stc-station-searches"><StationPicker id={`stc-rail-from-${activeDirection}`} label="From station" city={context.from} value={activeDirection === 'outbound' ? stationFrom : stationTo} onChange={activeDirection === 'outbound' ? setStationFrom : setStationTo}/><StationPicker id={`stc-rail-to-${activeDirection}`} label="To station" city={context.to} value={activeDirection === 'outbound' ? stationTo : stationFrom} onChange={activeDirection === 'outbound' ? setStationTo : setStationFrom}/><label className="stc-class-field">Train class<select value={selectedClasses[activeDirection]} onChange={(event) => setSelectedClasses((value) => ({ ...value, [activeDirection]: event.target.value }))}>{TRAIN_CLASSES.map((code) => <option key={code} value={code}>{code === 'ALL' ? 'ALL · All classes' : code === 'SL' ? 'SL · Sleeper' : code === '2S' ? '2S · Second Sitting' : code === 'CC' ? 'CC · AC Chair Car' : code === 'EC' ? 'EC · Exec. Chair Car' : code === '3E' ? '3E · AC 3 Economy' : `${code} · ${code === '1A' ? 'First' : code === '2A' ? 'Second' : 'Third'} AC`}</option>)}</select></label></div>
          {currentTrains.length ? <><div className="stc-provider-intro"><div><span className="section-kicker">{currentResult.railSource || 'RAIL INVENTORY'}</span><h4>{currentTrains.length} of {currentResult.trains.length} train(s)</h4><p>{currentResult.railError || `Showing live trains for ${formatIndiaCalendarDate(context.date)}. Click any class pill or Select train to compare fares; book on AbhiBus or RedBus.`}</p></div><label>Sort<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="recommended">Recommended</option><option value="price">Fare</option><option value="duration">Duration</option><option value="departure">Departure time</option></select></label></div><div className="stc-result-list">{(showAllTrains[activeDirection] ? currentTrains : currentTrains.slice(0, 15)).map((train) => <TrainResult key={train.id || train.trainNumber} train={train} travellers={travellers} selected={selectedTrain[activeDirection] === String(train.id || train.trainNumber)} selectedClass={selectedClasses[activeDirection]} onSelect={() => { setSelectedTrain((value) => ({ ...value, [activeDirection]: String(train.id || train.trainNumber) })); setMode(activeDirection, 'train'); }} onSelectClass={(clsCode) => { setSelectedTrain((value) => ({ ...value, [activeDirection]: String(train.id || train.trainNumber) })); setSelectedClasses((value) => ({ ...value, [activeDirection]: clsCode })); setMode(activeDirection, 'train'); }} abhibusUrl={currentResult?.railAbhiUrl} redbusUrl={currentResult?.railRedUrl || externalUrls(activeDirection).rail}/>)}</div>{currentTrains.length > 15 && <div className="stc-view-more-wrap"><button type="button" className="small-btn stc-view-more-btn" onClick={() => setShowAllTrains((v) => ({ ...v, [activeDirection]: !v[activeDirection] }))}>{showAllTrains[activeDirection] ? 'Show top 15 trains' : `View all ${currentTrains.length} trains (+${currentTrains.length - 15} more)`}</button></div>}</> : <div className="stc-provider-empty"><TrainFront size={22}/><b>{currentResult?.trains?.length ? `No trains offer ${selectedClasses[activeDirection]} class on this route` : 'No train results returned for this exact route and date'}</b><span>{currentResult?.trains?.length ? 'Try switching Train class to "ALL · All classes" to view all available trains.' : currentResult?.railError || 'Try checking AbhiBus Trains or RedBus directly below.'}</span></div>}
          <div className="stc-fallback-row"><span>Select any train and class above to compare its fare against Car, Bus, and Flight. Final booking happens on AbhiBus or RedBus.</span><div className="stc-bus-book-links"><a className="small-btn" href={currentResult?.railAbhiUrl || 'https://trains.abhibus.com/'} target="_blank" rel="noreferrer">Book on AbhiBus <ExternalLink size={13}/></a><a className="small-btn" href={currentResult?.railRedUrl || externalUrls(activeDirection).rail} target="_blank" rel="noreferrer">Book on RedBus <ExternalLink size={13}/></a></div></div>
        </div>}

        {activeMode === 'flight' && <div className="stc-provider-content">
          {currentFlights.length ? <><div className="stc-provider-intro"><div><span className="section-kicker">{currentResult.flightSource || 'FLIGHT INVENTORY'}</span><h4>{currentFlights.length} flight option(s) returned</h4><p>Showing airlines, flight numbers, airports, stops, timings, and available fares from {currentResult.flightSource || 'provider listings'}. Select a flight to compare costs or book directly.</p></div><label>Sort<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="recommended">Recommended</option><option value="price">Price</option><option value="duration">Duration</option><option value="departure">Departure time</option></select></label></div><div className="stc-result-list">{(showAllFlights[activeDirection] ? currentFlights : currentFlights.slice(0, 15)).map((flight) => <FlightResult key={flight.id} flight={flight} travellers={travellers} selected={selectedFlight[activeDirection] === flight.id} onSelect={() => { setSelectedFlight((value) => ({ ...value, [activeDirection]: flight.id })); setMode(activeDirection, 'flight'); }} mmtUrl={currentResult?.flightMmtUrl} cleartripUrl={currentResult?.flightCleartripUrl} googleUrl={currentResult?.flightGoogleUrl || externalUrls(activeDirection).flight}/>)}</div>{currentFlights.length > 15 && <div className="stc-view-more-wrap"><button type="button" className="small-btn stc-view-more-btn" onClick={() => setShowAllFlights((v) => ({ ...v, [activeDirection]: !v[activeDirection] }))}>{showAllFlights[activeDirection] ? 'Show top 15 flights' : `View all ${currentFlights.length} flights (+${currentFlights.length - 15} more)`}</button></div>}</> : <div className="stc-provider-empty"><Plane size={22}/><b>No flights returned for this route and date</b><span>{currentResult?.flightReason || 'Try checking MakeMyTrip, Cleartrip, or Google Flights directly below.'}</span></div>}
          <div className="stc-fallback-row"><span>Select any flight above to compare its fare against Car, Bus, and Train. Final booking happens on MakeMyTrip, IndiGo, Cleartrip, Skyscanner, or Google Flights.</span><div className="stc-bus-book-links">{currentResult?.flightSkyscannerUrl && <a className="small-btn" href={currentResult.flightSkyscannerUrl} target="_blank" rel="noreferrer">Book on Skyscanner <ExternalLink size={13}/></a>}{currentResult?.flightCleartripUrl && <a className="small-btn" href={currentResult.flightCleartripUrl} target="_blank" rel="noreferrer">Book on Cleartrip <ExternalLink size={13}/></a>}<a className="small-btn" href={currentResult?.flightMmtUrl || 'https://www.makemytrip.com/flights/'} target="_blank" rel="noreferrer">Book on MakeMyTrip <ExternalLink size={13}/></a><a className="small-btn" href={currentResult?.flightGoogleUrl || externalUrls(activeDirection).flight} target="_blank" rel="noreferrer">Google Flights <ExternalLink size={13}/></a></div></div>
        </div>}
      </div>

      <div className="stc-final-breakdown">
        <div><span className="section-kicker"><Wallet size={13}/> JOURNEY COST BREAKDOWN</span><h3>Selected route and transport</h3><p>Change the mode for each direction above; the full total recalculates from returned values.</p></div>
        <div className="stc-final-legs">{directions.map((direction) => { const option = modeOption(direction, selectedModes[direction]); return <div key={direction}><span>{DIRECTION_NAMES[direction]} · {modeMeta(selectedModes[direction]).title}</span><b>{option?.totalCost != null ? `${option.estimated ? '~' : ''}${money(option.totalCost)}` : 'Price unavailable'}</b><small>{option?.durationMinutes ? formatTravelDuration(option.durationMinutes) : 'Journey time unavailable'}{option?.estimated ? ' · estimate' : ''}</small></div>; })}</div>
        <div className="stc-final-total"><small>Combined selected fare / cost</small><b>{selectedJourneyTotal == null ? 'Incomplete' : money(selectedJourneyTotal)}</b><span>{journeyTotalNote}</span></div>
      </div>
      <p className="stc-data-note">Provider schedule data, live fares, vehicle estimates, and cached data are labeled separately. Last search: {new Date(legResults.outbound.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST. One provider failure does not cancel other mode results.</p>
    </>}

    {!legResults.outbound && !loading && <div className="comparison-placeholder"><Route size={20}/><span>Choose one-way or round-trip dates, then compare. Private car is selected by default. Each transport mode has a detailed results area; live inventory appears only when a provider returns it.</span></div>}
  </section>;
}

