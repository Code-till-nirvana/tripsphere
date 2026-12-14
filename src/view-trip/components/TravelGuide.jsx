/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  CloudSun,
  Compass,
  ExternalLink,
  Hospital,
  Lock,
  MapPin,
  MessageSquare,
  PhoneCall,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Unlock,
  Utensils,
} from 'lucide-react';
import { getDestinationImage } from '@/service/ImageService';
import { getLiveEvents } from '@/service/TravelApi';
import { buildWeatherPackingList, resolveCountryFacts } from '@/service/TravelGuideData';
import { answerGuideQuestion, buildDestinationGuideContent, prioritizeGuideEvents } from '@/service/CuratedGuideDetails';
import { loadLeaflet } from '@/service/LeafletLoader';
import { setupMapScrollGuard } from '@/service/LeafletInteractionLock';
import { useLenis } from '@/context/LenisContextValue';

const GUIDE_SECTIONS = [
  { id: 'tg-food', label: 'Food & Cuisine', Icon: Utensils },
  { id: 'tg-festivals', label: 'Festivals & Events', Icon: CalendarDays },
  { id: 'tg-culture', label: 'Culture & Etiquette', Icon: BookOpen },
  { id: 'tg-shopping', label: 'Shopping & Markets', Icon: ShoppingBag },
  { id: 'tg-safety', label: 'Rules & Safety', Icon: ShieldAlert },
  { id: 'tg-emergency', label: 'Emergency Numbers', Icon: PhoneCall },
  { id: 'tg-essentials', label: 'Travel Essentials', Icon: CloudSun },
];

const STARTER_QUESTIONS = [
  'What food & street eats should I try?',
  'Which markets are best & what should I buy?',
  'What festivals happen during my dates?',
  'What are the local rules, laws & scams?',
  'What languages & phrases help here?',
  'What should I pack for this forecast?',
];

function parseGeo(str) {
  if (!str) return null;
  const parts = String(str).split(',').map((s) => Number(s.trim()));
  return Number.isFinite(parts[0]) && Number.isFinite(parts[1]) ? parts : null;
}

function readBookmarks(tripId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(`tripsphere:bookmarks:${tripId || 'default'}`) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function TravelGuide({ trip, weather = [] }) {
  const selection = trip?.userSelection || {};
  const destinationLabel = selection.location?.label || 'Your Destination';
  const city = selection.location?.city || destinationLabel.split(',')[0].trim();
  const startDate = selection.startDate || '';
  const itinerary = useMemo(() => trip?.tripData?.itinerary || [], [trip?.tripData?.itinerary]);
  const destCoords = selection.location?.location;

  const daysCount = Number(selection.noOfDays) || itinerary.length || 3;
  const endDate = useMemo(() => {
    if (selection.endDate) return String(selection.endDate).slice(0, 10);
    if (!startDate) return '';
    const d = new Date(`${startDate}T12:00:00`);
    if (Number.isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + Math.max(1, daysCount) - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, [selection.endDate, startDate, daysCount]);

  const [heroPhoto, setHeroPhoto] = useState('');
  const [eventsData, setEventsData] = useState([]);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState('tg-food');
  const [mapFilter, setMapFilter] = useState('all');
  const [mapUnlocked, setMapUnlocked] = useState(false);
  const [bookmarks, setBookmarks] = useState(() => readBookmarks(trip?.id));
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: `Welcome to the ${city} Travel Guide. Ask about local dishes, street food, markets, festivals during your dates, cultural etiquette, rules & safety, or packing.`,
      tag: 'Curated & Trip Guide Ready',
    },
  ]);

  const mapContainerRef = useRef(null);
  const mapWrapRef = useRef(null);
  const mapGuardRef = useRef(null);
  const { scrollTo } = useLenis();
  const countryFacts = useMemo(() => resolveCountryFacts(destinationLabel), [destinationLabel]);
  const packingList = useMemo(() => buildWeatherPackingList(weather), [weather]);
  const guide = useMemo(
    () => buildDestinationGuideContent({ destinationLabel, city, countryFacts, itinerary }),
    [destinationLabel, city, countryFacts, itinerary],
  );
  const prioritizedEvents = useMemo(() => prioritizeGuideEvents(eventsData), [eventsData]);

  const jumpToCategory = (id) => {
    setActiveCategory(id);
    const el = document.getElementById(id);
    if (el) {
      if (el.tagName === 'DETAILS') el.open = true;
      scrollTo(`#${id}`, { offset: -145 });
    }
  };

  useEffect(() => {
    setBookmarks(readBookmarks(trip?.id));
    setMessages([
      {
        role: 'assistant',
        text: `Welcome to the ${city} Travel Guide. Ask about local dishes, street food, markets, festivals during your dates, cultural etiquette, rules & safety, or packing.`,
        tag: 'Curated & Trip Guide Ready',
      },
    ]);
  }, [trip?.id, city]);

  useEffect(() => {
    try {
      localStorage.setItem(`tripsphere:bookmarks:${trip?.id || 'default'}`, JSON.stringify(bookmarks));
    } catch {
      // ignore storage errors
    }
  }, [bookmarks, trip?.id]);

  useEffect(() => {
    let active = true;
    setHeroPhoto('');
    setEventsData([]);

    getDestinationImage(destinationLabel).then((url) => {
      if (active && url) setHeroPhoto(url);
    });

    if (city) {
      setEventsLoading(true);
      getLiveEvents({ city, startDate, endDate })
        .then((res) => {
          if (active) setEventsData(Array.isArray(res?.events) ? res.events : []);
        })
        .finally(() => {
          if (active) setEventsLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [destinationLabel, city, startDate, endDate]);

  const mapPins = useMemo(() => {
    const pins = [];
    itinerary.forEach((day, idx) => {
      (day?.plan || []).forEach((stop) => {
        const coords = parseGeo(stop.geo_coordinates);
        if (coords) {
          pins.push({
            name: stop.place,
            category: /food|cafe|restaurant|market/i.test(stop.category) ? 'food' : 'culture',
            label: `Day ${idx + 1} · ${stop.place}`,
            lat: coords[0],
            lng: coords[1],
          });
        }
      });
    });
    if (destCoords?.lat && destCoords?.lng && !pins.length) {
      pins.push({
        name: city,
        category: 'culture',
        label: `${city} center`,
        lat: Number(destCoords.lat),
        lng: Number(destCoords.lng),
      });
    }
    return pins;
  }, [itinerary, destCoords, city]);

  useEffect(() => {
    const el = mapContainerRef.current;
    const wrap = mapWrapRef.current;
    if (!el || !wrap || !mapPins.length) return undefined;
    const filtered = mapFilter === 'all' ? mapPins : mapPins.filter((p) => p.category === mapFilter);
    const pointsToDraw = filtered.length ? filtered : mapPins;

    let active = true;
    let map;
    loadLeaflet()
      .then((L) => {
        if (!active || !mapContainerRef.current) return;
        const center = [pointsToDraw[0].lat, pointsToDraw[0].lng];
        map = L.map(el, {
          scrollWheelZoom: false,
          dragging: false,
          touchZoom: false,
          doubleClickZoom: false,
          attributionControl: true,
        }).setView(center, 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18,
          attribution: '© OpenStreetMap contributors',
        }).addTo(map);
        const markers = pointsToDraw.map((p) =>
          L.circleMarker([p.lat, p.lng], {
            radius: 7,
            color: '#fff',
            weight: 2.5,
            fillColor: p.category === 'food' ? '#c27d2b' : '#0b7a69',
            fillOpacity: 1,
          })
            .addTo(map)
            .bindPopup(p.label),
        );
        if (markers.length > 1) {
          const group = L.featureGroup(markers);
          map.fitBounds(group.getBounds(), { padding: [28, 28] });
        }
        mapGuardRef.current = setupMapScrollGuard(L, map, wrap, {
          onLockChange: (unlocked) => {
            if (active) setMapUnlocked(unlocked);
          },
        });
        window.setTimeout(() => map?.invalidateSize(), 0);
      })
      .catch(() => {});

    return () => {
      active = false;
      mapGuardRef.current?.cleanup?.();
      mapGuardRef.current = null;
      map?.remove();
    };
  }, [mapPins, mapFilter]);

  const toggleBookmark = (id) => {
    setBookmarks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const askAssistant = (questionText) => {
    const q = String(questionText || chatInput).trim();
    if (!q) return;
    setChatInput('');
    const answerText = answerGuideQuestion({
      question: q,
      city,
      destinationLabel,
      startDate,
      endDate,
      guide,
      eventsData,
      countryFacts,
      packingList,
      itinerary,
    });
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: q },
      {
        role: 'assistant',
        text: answerText,
        tag: guide.isCuratedCity ? `Curated ${city} Guide · Trip Data` : 'Trip Context Guide Assistant',
      },
    ]);
  };

  return (
    <section className="section-block ts-guide-section" aria-labelledby="ts-guide-heading">
      <div className="section-title">
        <div>
          <div className="section-kicker">
            <BookOpen size={14} aria-hidden="true" /> FIRST-TIME VISITOR HANDBOOK
          </div>
          <h2 id="ts-guide-heading">{city} Travel Guide &amp; Local Assistant</h2>
          <span>
            Structured traveller handbook: authentic local cuisine, verified dated festivals, cultural
            etiquette, specific shopping bazaars, laws vs safety customs, and offline assistant.
          </span>
        </div>
      </div>

      <div className="ts-guide-hero">
        {heroPhoto && <img src={heroPhoto} alt={`${city} editorial cover`} loading="lazy" />}
        <div className="ts-guide-hero-scrim" />
        <div className="ts-guide-hero-content">
          <div className="ts-guide-badge">
            <BookOpen size={14} aria-hidden="true" /> DESTINATION BRIEFING
          </div>
          <h3>First-Time Guide to {city}</h3>
          <p className="ts-guide-subtitle">{guide.intro}</p>
          <div className="ts-guide-hero-meta">
            {startDate && (
              <span>
                <CalendarDays size={14} aria-hidden="true" /> {startDate}{endDate && endDate !== startDate ? ` → ${endDate}` : ''}
              </span>
            )}
            {weather[0] && (
              <span>
                <CloudSun size={14} aria-hidden="true" /> {weather[0].min}°–{weather[0].max}°C
              </span>
            )}
            {countryFacts && (
              <span>
                <Compass size={14} aria-hidden="true" /> {countryFacts.currency} · {countryFacts.plug}
              </span>
            )}
            <span className="ts-ai-attribution">
              <Sparkles size={13} aria-hidden="true" />{' '}
              {guide.isCuratedCity ? 'Verified Curated City Handbook · No API key needed' : 'Trip-Grounded Guide · No API key needed'}
            </span>
          </div>
        </div>
      </div>

      <nav className="ts-guide-sticky-nav" aria-label="Travel guide categories">
        {GUIDE_SECTIONS.map(({ id, label, Icon }) => (
          <button
            type="button"
            key={id}
            className={activeCategory === id ? 'active' : ''}
            onClick={() => jumpToCategory(id)}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="ts-guide-layout">
        <div className="ts-guide-articles">
          <details id="tg-food" className="ts-guide-card" open>
            <summary>
              <Utensils size={18} aria-hidden="true" />
              <div>
                <h3>Food &amp; Local Cuisine</h3>
                <small>Famous dishes, street foods, sweets, local drinks &amp; where to try them</small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-food') ? ' saved' : ''}`}
                aria-label="Bookmark Food & Local Cuisine"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-food');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-food') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              <h4 className="ts-guide-subheading">Famous Local Dishes</h4>
              <div className="ts-guide-pills-grid">
                {guide.food.famousDishes.map((d) => (
                  <div className="ts-guide-subcard" key={d.name}>
                    <b>{d.name}</b>
                    <p>{d.note}</p>
                  </div>
                ))}
              </div>

              {guide.food.streetFood?.length > 0 && (
                <>
                  <h4 className="ts-guide-subheading">Popular Street Food</h4>
                  <ul className="ts-guide-list">
                    {guide.food.streetFood.map((item) => (
                      <li key={item.name}><strong>{item.name}:</strong> {item.note}</li>
                    ))}
                  </ul>
                </>
              )}

              {guide.food.regionalSpecialties?.length > 0 && (
                <>
                  <h4 className="ts-guide-subheading">Regional Specialties</h4>
                  <ul className="ts-guide-list">
                    {guide.food.regionalSpecialties.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </>
              )}

              {guide.food.sweetsAndSnacks?.length > 0 && (
                <>
                  <h4 className="ts-guide-subheading">Traditional Sweets &amp; Snacks</h4>
                  <ul className="ts-guide-list">
                    {guide.food.sweetsAndSnacks.map((item) => (
                      <li key={item.name}><strong>{item.name}:</strong> {item.note}</li>
                    ))}
                  </ul>
                </>
              )}

              {guide.food.drinks?.length > 0 && (
                <>
                  <h4 className="ts-guide-subheading">Local Drinks</h4>
                  <ul className="ts-guide-list">
                    {guide.food.drinks.map((drink) => (
                      <li key={drink}>{drink}</li>
                    ))}
                  </ul>
                </>
              )}

              {guide.food.verifiedPlaces?.length > 0 && (
                <>
                  <h4 className="ts-guide-subheading">Recommended Places &amp; Food Markets</h4>
                  <div className="ts-guide-pills-grid">
                    {guide.food.verifiedPlaces.map((spot) => (
                      <div className="ts-guide-subcard" key={spot.place}>
                        <b>{spot.place}</b>
                        <small className="ts-guide-submeta">{spot.area}</small>
                        <p>{spot.tryFor}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </details>

          <details id="tg-festivals" className="ts-guide-card" open>
            <summary>
              <CalendarDays size={18} aria-hidden="true" />
              <div>
                <h3>Festivals &amp; Events</h3>
                <small>
                  Verified dates, fairs &amp; national/regional observances ({startDate || 'trip start'}
                  {endDate && endDate !== startDate ? ` – ${endDate}` : ''})
                </small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-festivals') ? ' saved' : ''}`}
                aria-label="Bookmark Festivals"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-festivals');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-festivals') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              {eventsLoading ? (
                <p>Checking verified 2026–2027 festival calendars and live event listings for your dates…</p>
              ) : prioritizedEvents.length ? (
                <div className="ts-guide-events-stack">
                  {(showAllEvents ? prioritizedEvents : prioritizedEvents.slice(0, 8)).map((ev) => (
                    <article className="ts-guide-event-card" key={ev.id}>
                      <div className="ts-guide-event-head">
                        <b>{ev.name}</b>
                        <span className="ts-guide-event-pill">{ev.duration || `${ev.date}${ev.time ? ` · ${ev.time}` : ''}`}</span>
                      </div>
                      {ev.venue && <small className="ts-guide-submeta"><MapPin size={12} aria-hidden="true" /> {ev.venue}</small>}
                      {ev.description && <p>{ev.description}</p>}
                      {ev.whyVisit && <p><strong>Why visit:</strong> {ev.whyVisit}</p>}
                      <div className="ts-guide-event-foot">
                        <span>Source: {ev.source}</span>
                        {ev.url && (
                          <a href={ev.url} target="_blank" rel="noopener noreferrer">
                            Verify event source <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                  {prioritizedEvents.length > 8 && (
                    <button
                      type="button"
                      className="ts-pill-action"
                      onClick={() => setShowAllEvents((prev) => !prev)}
                    >
                      {showAllEvents
                        ? 'Show top 8 highlights'
                        : `Show all ${prioritizedEvents.length} verified events & expos`}
                    </button>
                  )}
                </div>
              ) : (
                <p>
                  No verified festivals, public holidays, or ticketed listings were confirmed between {startDate || 'your start date'} and {endDate || 'trip end'} in {city}. TripSphere only lists events with confirmed dates from official calendars or active ticketed providers.
                </p>
              )}
            </div>
          </details>

          <details id="tg-culture" className="ts-guide-card" open>
            <summary>
              <BookOpen size={18} aria-hidden="true" />
              <div>
                <h3>Culture, Traditions &amp; Language</h3>
                <small>Spoken languages, phrases, greetings, religious dress &amp; dining etiquette</small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-culture') ? ' saved' : ''}`}
                aria-label="Bookmark Culture"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-culture');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-culture') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              <h4 className="ts-guide-subheading">Common Languages</h4>
              <ul className="ts-guide-list">
                {guide.culture.languages.map((lang) => (
                  <li key={lang}>{lang}</li>
                ))}
              </ul>

              {guide.culture.phrases?.length > 0 && (
                <>
                  <h4 className="ts-guide-subheading">Useful Everyday Phrases</h4>
                  <div className="ts-guide-pills-grid">
                    {guide.culture.phrases.map((p) => (
                      <div className="ts-guide-subcard" key={p.phrase}>
                        <b>{p.phrase}</b>
                        {p.pronunciation && <small className="ts-guide-submeta">{p.pronunciation}</small>}
                        <p>{p.meaning}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <h4 className="ts-guide-subheading">Traditions &amp; Local Customs</h4>
              <ul className="ts-guide-list">
                {guide.culture.traditionsAndCustoms.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h4 className="ts-guide-subheading">Greetings &amp; Social Manners</h4>
              <ul className="ts-guide-list">
                {guide.culture.greetingsAndManners.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h4 className="ts-guide-subheading">Dress Expectations at Religious Sites</h4>
              <ul className="ts-guide-list">
                {guide.culture.dressExpectations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              <h4 className="ts-guide-subheading">Dining Etiquette &amp; Before Arriving</h4>
              <ul className="ts-guide-list">
                {guide.culture.diningEtiquette.map((item) => (
                  <li key={item}>{item}</li>
                ))}
                {guide.culture.preArrivalTips.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </details>

          <details id="tg-shopping" className="ts-guide-card" open>
            <summary>
              <ShoppingBag size={18} aria-hidden="true" />
              <div>
                <h3>Shopping &amp; Local Markets</h3>
                <small>Verified bazaars, exact locations, specialties &amp; practical buying tips</small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-shopping') ? ' saved' : ''}`}
                aria-label="Bookmark Shopping"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-shopping');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-shopping') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              <div className="ts-guide-events-stack">
                {guide.markets.map((m) => (
                  <article className="ts-guide-event-card" key={m.name}>
                    <div className="ts-guide-event-head">
                      <b>{m.name}</b>
                      <span className="ts-guide-event-pill">{m.location}</span>
                    </div>
                    <p><strong>Famous for:</strong> {m.famousFor}</p>
                    <p><strong>What to buy:</strong> {m.whatToBuy}</p>
                    <p><strong>Best to look for:</strong> {m.bestLookFor}</p>
                    <p><strong>Practical advice:</strong> {m.advice}</p>
                  </article>
                ))}
              </div>
            </div>
          </details>

          <details id="tg-safety" className="ts-guide-card" open>
            <summary>
              <ShieldAlert size={18} aria-hidden="true" />
              <div>
                <h3>Rules, Laws &amp; Safety</h3>
                <small>Official regulations clearly separated from local customs &amp; scam precautions</small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-safety') ? ' saved' : ''}`}
                aria-label="Bookmark Safety"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-safety');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-safety') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              <h4 className="ts-guide-subheading">Official Laws &amp; Enforced Regulations</h4>
              <ul className="ts-guide-list">
                {guide.safety.officialLaws.map((r) => <li key={r}>{r}</li>)}
              </ul>

              <h4 className="ts-guide-subheading">Religious &amp; Monument Site Rules</h4>
              <ul className="ts-guide-list">
                {guide.safety.siteRules.map((r) => <li key={r}>{r}</li>)}
              </ul>

              <h4 className="ts-guide-subheading">Safety Precautions &amp; Scam Awareness</h4>
              <ul className="ts-guide-list">
                {guide.safety.safetyPrecautions.map((r) => <li key={r}>{r}</li>)}
              </ul>

              <h4 className="ts-guide-subheading">What to Carry</h4>
              <ul className="ts-guide-list">
                {guide.safety.carryItems.map((r) => <li key={r}>{r}</li>)}
              </ul>

              <h4 className="ts-guide-subheading">What to Avoid</h4>
              <ul className="ts-guide-list">
                {guide.safety.avoid.map((r) => <li key={r}>{r}</li>)}
              </ul>

              <span className="ts-source-note">Official statutes apply as enforced locally; always obey posted signage at monuments and transit hubs.</span>
            </div>
          </details>

          <details id="tg-emergency" className="ts-guide-card" open>
            <summary>
              <PhoneCall size={18} aria-hidden="true" />
              <div>
                <h3>Emergency &amp; Important Numbers</h3>
                <small>Official verified national emergency dispatch lines</small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-emergency') ? ' saved' : ''}`}
                aria-label="Bookmark Emergency Numbers"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-emergency');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-emergency') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              {countryFacts ? (
                <div className="ts-emergency-grid">
                  <div><small>POLICE</small><b className="tabular-nums">{countryFacts.police}</b></div>
                  <div><small>AMBULANCE / MEDICAL</small><b className="tabular-nums">{countryFacts.ambulance}</b></div>
                  <div><small>FIRE SERVICES</small><b className="tabular-nums">{countryFacts.fire}</b></div>
                  <div><small>TOURIST HELPLINE</small><b>{countryFacts.touristHelpline}</b></div>
                  <div><small>ROADSIDE</small><b>{countryFacts.roadside}</b></div>
                </div>
              ) : (
                <p>
                  Verified national emergency directory numbers were not automatically matched for this territory. Confirm local Police, Ambulance, and Embassy numbers immediately at check-in.
                </p>
              )}
              <a
                className="ts-inline-link"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`hospitals near ${city}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                <Hospital size={14} aria-hidden="true" /> Find nearby hospitals on Google Maps
              </a>
            </div>
          </details>

          <details id="tg-essentials" className="ts-guide-card" open>
            <summary>
              <CloudSun size={18} aria-hidden="true" />
              <div>
                <h3>First-Time Arrival &amp; Travel Essentials</h3>
                <small>Transit card, SIM/eSIM, currency, power &amp; forecast packing</small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-essentials') ? ' saved' : ''}`}
                aria-label="Bookmark Travel Essentials"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-essentials');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-essentials') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              <ul className="ts-guide-list">
                <li><b>Arrival &amp; Transit Card:</b> Pick up a reloadable metro/transit smartcard or use official counter taxis rather than unmetered solicitors outside arrivals.</li>
                <li><b>SIM &amp; Connectivity:</b> Ensure active local mobile data/UPI or offline maps downloaded before leaving the airport or railway station.</li>
                {packingList.map((item, i) => <li key={i}>{item}</li>)}
                {countryFacts && (
                  <>
                    <li><b>Currency &amp; Payments:</b> {countryFacts.currency} — carry modest small bills alongside digital payments for market stalls and entry gates.</li>
                    <li><b>Power &amp; Plugs:</b> {countryFacts.plug} — pack a universal surge-protected adapter if travelling internationally.</li>
                  </>
                )}
              </ul>
            </div>
          </details>
        </div>

        <aside className="ts-guide-sidebar">
          <div className="ts-guide-map-card">
            <div className="ts-guide-map-head">
              <div>
                <small>DISTRICT PINBOARD</small>
                <h4>{city} Interactive Map</h4>
              </div>
              <div className="ts-guide-map-filters">
                {['all', 'culture', 'food'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={mapFilter === f}
                    className={mapFilter === f ? 'active' : ''}
                    onClick={() => setMapFilter(f)}
                  >
                    {f === 'all' ? 'All' : f === 'culture' ? 'Sights' : 'Food'}
                  </button>
                ))}
              </div>
            </div>
            {mapPins.length ? (
              <div ref={mapWrapRef} className="ts-map-guard-wrap">
                <div ref={mapContainerRef} className="ts-guide-leaflet" />
                {!mapUnlocked ? (
                  <button
                    type="button"
                    className="ts-map-lock-shield"
                    onClick={() => mapGuardRef.current?.unlock?.()}
                    aria-label="Unlock district map to zoom and pan"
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
                    <Lock size={12} aria-hidden="true" /> Lock map to scroll page
                  </button>
                )}
              </div>
            ) : (
              <div className="ts-guide-map-empty">
                <MapPin size={18} aria-hidden="true" />
                <span>Coordinates unavailable for district pinboard.</span>
              </div>
            )}
          </div>

          <div className="ts-guide-chat-card">
            <div className="ts-guide-chat-head">
              <MessageSquare size={17} aria-hidden="true" />
              <div>
                <h4>{city} Destination Assistant</h4>
                <small>Curated guide data · live events &amp; itinerary (no API key required)</small>
              </div>
            </div>

            <div className="ts-guide-starters">
              {STARTER_QUESTIONS.map((q) => (
                <button key={q} type="button" onClick={() => askAssistant(q)}>
                  {q}
                </button>
              ))}
            </div>

            <div className="ts-guide-messages" role="log" aria-live="polite" data-lenis-prevent>
              {messages.map((m, idx) => (
                <div key={idx} className={`ts-guide-msg is-${m.role}`}>
                  {m.tag && <small>{m.tag}</small>}
                  <p>{m.text}</p>
                </div>
              ))}
            </div>

            <form
              className="ts-guide-chat-form"
              onSubmit={(e) => {
                e.preventDefault();
                askAssistant(chatInput);
              }}
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Ask about ${city} food, markets, festivals, rules…`}
                aria-label={`Ask destination guide question about ${city}`}
              />
              <button type="submit" disabled={!chatInput.trim()} aria-label="Send question">
                <Send size={15} aria-hidden="true" />
              </button>
            </form>
          </div>
        </aside>
      </div>
    </section>
  );
}
