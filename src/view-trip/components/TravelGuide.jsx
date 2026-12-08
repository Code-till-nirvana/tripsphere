/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  CloudSun,
  Compass,
  Hospital,
  MapPin,
  MessageSquare,
  PhoneCall,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { getDestinationImage } from '@/service/ImageService';
import { getLiveEvents } from '@/service/TravelApi';
import { generateWithGemini } from '@/service/AIModel';
import { buildWeatherPackingList, resolveCountryFacts } from '@/service/TravelGuideData';
import { loadLeaflet } from '@/service/LeafletLoader';
import { useLenis } from '@/context/LenisContextValue';

const GUIDE_SECTIONS = [
  { id: 'tg-food', label: 'Food & Cuisine', Icon: Utensils },
  { id: 'tg-festivals', label: 'Festivals & Events', Icon: CalendarDays },
  { id: 'tg-culture', label: 'Culture & Etiquette', Icon: BookOpen },
  { id: 'tg-shopping', label: 'Shopping & Markets', Icon: ShoppingBag },
  { id: 'tg-safety', label: 'Rules & Safety', Icon: ShieldAlert },
  { id: 'tg-emergency', label: 'Emergency Numbers', Icon: PhoneCall },
  { id: 'tg-essentials', label: 'Travel Essentials', Icon: CloudSun },
  { id: 'tg-gems', label: 'Hidden Gems', Icon: Compass },
];

const STARTER_QUESTIONS = [
  'What food should I try here?',
  'What are the local rules?',
  'What should I pack?',
  'Which places should I visit?',
  'What festivals are happening during my trip?',
];

function parseGeo(str) {
  if (!str) return null;
  const parts = String(str).split(',').map((s) => Number(s.trim()));
  return Number.isFinite(parts[0]) && Number.isFinite(parts[1]) ? parts : null;
}

function sanitizeAiGuide(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return {
    intro: typeof raw.intro === 'string' ? raw.intro : '',
    dishes: Array.isArray(raw.dishes) ? raw.dishes.filter((d) => d && d.name) : [],
    streetFood: typeof raw.streetFood === 'string' ? raw.streetFood : '',
    vegetarianNote: typeof raw.vegetarianNote === 'string' ? raw.vegetarianNote : '',
    phrases: Array.isArray(raw.phrases) ? raw.phrases.filter((p) => p && p.phrase) : [],
    customs: Array.isArray(raw.customs) ? raw.customs.filter((c) => typeof c === 'string') : [],
    markets: Array.isArray(raw.markets) ? raw.markets.filter((m) => m && m.name) : [],
    rules: Array.isArray(raw.rules) ? raw.rules.filter((r) => typeof r === 'string') : [],
    hiddenGems: Array.isArray(raw.hiddenGems) ? raw.hiddenGems.filter((g) => g && g.name) : [],
  };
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

  const [heroPhoto, setHeroPhoto] = useState('');
  const [aiGuide, setAiGuide] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [eventsData, setEventsData] = useState([]);
  const [activeCategory, setActiveCategory] = useState('tg-food');
  const [mapFilter, setMapFilter] = useState('all');
  const [bookmarks, setBookmarks] = useState(() => readBookmarks(trip?.id));
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: `Ask anything about ${city} — local cuisine, neighborhood customs, packing for the forecast, or scheduled stops.`,
      tag: 'Concierge Ready',
    },
  ]);

  const mapContainerRef = useRef(null);
  const { scrollTo } = useLenis();
  const countryFacts = useMemo(() => resolveCountryFacts(destinationLabel), [destinationLabel]);
  const packingList = useMemo(() => buildWeatherPackingList(weather), [weather]);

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
        text: `Ask anything about ${city} — local cuisine, neighborhood customs, packing for the forecast, or scheduled stops.`,
        tag: 'Concierge Ready',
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
    setAiGuide(null);
    setEventsData([]);

    getDestinationImage(destinationLabel).then((url) => {
      if (active && url) setHeroPhoto(url);
    });

    const daysCount = Number(selection.noOfDays) || itinerary.length || 3;
    const endDate = (() => {
      if (!startDate) return '';
      const d = new Date(`${startDate}T12:00:00`);
      if (Number.isNaN(d.getTime())) return '';
      d.setDate(d.getDate() + Math.max(1, daysCount) - 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();

    if (city) {
      getLiveEvents({ city, startDate, endDate }).then((res) => {
        if (active) setEventsData(Array.isArray(res?.events) ? res.events : []);
      });
    }

    setAiLoading(true);
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(city)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((wiki) => {
        if (active && wiki?.extract) {
          setAiGuide((prev) => ({
            intro: prev?.intro || wiki.extract.split('. ').slice(0, 2).join('. ') + '.',
            dishes: prev?.dishes || [],
            streetFood: prev?.streetFood || '',
            vegetarianNote: prev?.vegetarianNote || '',
            phrases: prev?.phrases || [],
            customs: prev?.customs || [],
            markets: prev?.markets || [],
            rules: prev?.rules || [],
            hiddenGems: prev?.hiddenGems || [],
          }));
        }
      })
      .catch(() => {});

    const guidePrompt = `Write an editorial travel guide JSON for ${destinationLabel} (travel starting ${startDate || 'soon'}). Return JSON only with keys:
{
  "intro": "2 vivid editorial sentences about the city's character",
  "dishes": [{"name": "...", "note": "..."}],
  "streetFood": "...",
  "vegetarianNote": "...",
  "phrases": [{"phrase": "...", "meaning": "..."}],
  "customs": ["..."],
  "markets": [{"name": "...", "specialty": "..."}],
  "rules": ["..."],
  "hiddenGems": [{"name": "...", "why": "..."}]
}
Keep everything concise, factual, and culturally accurate. Never invent phone numbers.`;

    generateWithGemini(guidePrompt)
      .then((res) => {
        const clean = sanitizeAiGuide(res);
        if (active && clean) setAiGuide(clean);
      })
      .finally(() => {
        if (active) setAiLoading(false);
      });

    return () => {
      active = false;
    };
  }, [destinationLabel, city, startDate, selection.noOfDays, itinerary.length]);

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
    if (!el || !mapPins.length) return undefined;
    const filtered = mapFilter === 'all' ? mapPins : mapPins.filter((p) => p.category === mapFilter);
    const pointsToDraw = filtered.length ? filtered : mapPins;

    let active = true;
    let map;
    loadLeaflet()
      .then((L) => {
        if (!active || !mapContainerRef.current) return;
        const center = [pointsToDraw[0].lat, pointsToDraw[0].lng];
        map = L.map(el, { scrollWheelZoom: false, attributionControl: true }).setView(center, 12);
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
            .bindPopup(p.label)
        );
        if (markers.length > 1) {
          const group = L.featureGroup(markers);
          map.fitBounds(group.getBounds(), { padding: [28, 28] });
        }
        window.setTimeout(() => map?.invalidateSize(), 0);
      })
      .catch(() => {});

    return () => {
      active = false;
      map?.remove();
    };
  }, [mapPins, mapFilter]);

  const toggleBookmark = (id) => {
    setBookmarks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const askAssistant = async (questionText) => {
    const q = String(questionText || chatInput).trim();
    if (!q || chatBusy) return;
    setChatInput('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setChatBusy(true);

    const stopNames = itinerary
      .flatMap((d) => (d.plan || []).map((p) => p.place))
      .filter(Boolean)
      .slice(0, 8);
    const contextSummary = `Destination: ${destinationLabel}. Start date: ${startDate || 'unspecified'}. Planned stops: ${stopNames.join(', ') || 'none'}. Weather packing: ${packingList.join('; ')}. Events found: ${eventsData.slice(0, 4).map((e) => `${e.name} (${e.date})`).join(', ') || 'none returned'}. Emergency police/ambulance: ${countryFacts ? `${countryFacts.police} / ${countryFacts.ambulance}` : 'verify locally'}.`;

    const aiReply = await generateWithGemini(
      `Answer as a concise luxury travel guide for ${destinationLabel}. Context: ${contextSummary}. User question: "${q}". Return JSON only: {"answer": "..."}. Never invent unverified emergency numbers or ticket prices.`
    ).catch(() => null);

    let answerText = aiReply?.answer;
    let sourceTag = 'AI Travel Guide Suggestion';

    if (!answerText) {
      sourceTag = 'Grounded Trip Context';
      const lower = q.toLowerCase();
      if (/pack|cloth|weather/.test(lower)) {
        answerText = `Based on your ${city} forecast: ${packingList.join(' · ')}.`;
      } else if (/rule|law|safe|emergen|hospital|police/.test(lower)) {
        answerText = countryFacts
          ? `Verified official emergency lines for ${countryFacts.countryName}: Police ${countryFacts.police}, Ambulance ${countryFacts.ambulance}, Fire ${countryFacts.fire}${countryFacts.touristHelpline ? `, Tourist helpline ${countryFacts.touristHelpline}` : ''}. Always confirm venue-specific dress/photo rules on-site.`
          : `Always carry digital ID copies, verify local dress and photography signage at heritage or religious sites in ${city}, and confirm local emergency numbers upon arrival.`;
      } else if (/festival|event|happening/.test(lower)) {
        answerText = eventsData.length
          ? `Verified happenings during your dates: ${eventsData.slice(0, 4).map((e) => `${e.name} (${e.date})`).join('; ')}.`
          : `No live ticketed festival dates were returned for your exact ${startDate || 'selected'} window — check local municipal calendars on arrival.`;
      } else if (/place|visit|itinerary|stop/.test(lower)) {
        answerText = stopNames.length
          ? `Your active ${city} itinerary highlights: ${stopNames.join(', ')}. Open Route View above to optimize travel hops.`
          : `Explore ${city}'s historic core, neighborhood cafes, and parks in the Explore section above.`;
      } else {
        answerText = aiGuide?.dishes?.length
          ? `For ${city}, look out for ${(aiGuide.dishes || []).map((d) => d.name).join(', ')}${aiGuide.vegetarianNote ? ` (${aiGuide.vegetarianNote})` : ''}. Check Explore → Food above for mapped local restaurants.`
          : `Browse Explore → Food & Restaurants and Explore → Cafes above for mapped local eateries, regional kitchens, and tea/coffee spots around ${city}.`;
      }
    }

    setMessages((prev) => [...prev, { role: 'assistant', text: answerText, tag: sourceTag }]);
    setChatBusy(false);
  };

  return (
    <section className="section-block ts-guide-section" aria-labelledby="ts-guide-heading">
      <div className="section-title">
        <div>
          <div className="section-kicker">
            <BookOpen size={14} aria-hidden="true" /> FIRST-TIME VISITOR HANDBOOK
          </div>
          <h2 id="ts-guide-heading">{city} Travel Guide &amp; Local Concierge</h2>
          <span>
            Practical first-timer essentials: arrival logistics, regional dining, local customs,
            verified emergency dispatch numbers, and interactive district help.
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
          <p className="ts-guide-subtitle">
            {aiGuide?.intro ||
              `Cultural etiquette, regional cuisine, verified safety contacts, weather packing, and interactive district notes curated for your ${city} stay.`}
          </p>
          <div className="ts-guide-hero-meta">
            {startDate && (
              <span>
                <CalendarDays size={14} aria-hidden="true" /> Starting {startDate}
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
              {aiLoading ? 'Preparing concierge notes…' : 'Live & curated destination concierge'}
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
                <small>Regional specialties, street eats &amp; vegetarian notes</small>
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
              {aiGuide?.dishes?.length ? (
                <div className="ts-guide-pills-grid">
                  {aiGuide.dishes.map((d) => (
                    <div className="ts-guide-subcard" key={d.name}>
                      <b>{d.name}</b>
                      <p>{d.note}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p>
                  Explore regional specialties near {city} inside <b>Explore → Food</b> and{' '}
                  <b>Explore → Cafes</b> above, mapped directly from live venue listings.
                </p>
              )}
              {aiGuide?.streetFood && <p><strong>Street food:</strong> {aiGuide.streetFood}</p>}
              {aiGuide?.vegetarianNote && <p><strong>Vegetarian options:</strong> {aiGuide.vegetarianNote}</p>}
              <span className="ts-source-note">
                {aiGuide ? 'AI-generated culinary overview · confirm hours locally' : 'Venue locations sourced via Explore map'}
              </span>
            </div>
          </details>

          <details id="tg-festivals" className="ts-guide-card" open>
            <summary>
              <CalendarDays size={18} aria-hidden="true" />
              <div>
                <h3>Festivals &amp; Events</h3>
                <small>Verified public holidays &amp; cultural happenings for your dates</small>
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
              {eventsData.length ? (
                <ul className="ts-guide-list">
                  {eventsData.slice(0, 6).map((ev) => (
                    <li key={ev.id}>
                      <b>{ev.name}</b> — <span>{ev.date}{ev.time ? ` · ${ev.time}` : ''} ({ev.source})</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>
                  No verified ticketed events or national observances overlapped your exact {startDate || 'trip'} window in {city}. Check the Live Events section above to run a manual search.
                </p>
              )}
            </div>
          </details>

          <details id="tg-culture" className="ts-guide-card" open>
            <summary>
              <BookOpen size={18} aria-hidden="true" />
              <div>
                <h3>Culture, Language &amp; Traditions</h3>
                <small>Local phrases, customs, dress &amp; heritage manners</small>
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
              {countryFacts && (
                <p><strong>Primary spoken languages:</strong> {countryFacts.language}</p>
              )}
              {aiGuide?.phrases?.length ? (
                <div className="ts-guide-pills-grid">
                  {aiGuide.phrases.map((p) => (
                    <div className="ts-guide-subcard" key={p.phrase}>
                      <b>{p.phrase}</b>
                      <p>{p.meaning}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              {aiGuide?.customs?.length ? (
                <ul className="ts-guide-list">
                  {aiGuide.customs.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              ) : (
                <p>
                  Respect quiet zones inside shrines, temples, and residential quarters, remove footwear where posted, and carry modest shoulder coverage for religious interiors.
                </p>
              )}
            </div>
          </details>

          <details id="tg-shopping" className="ts-guide-card">
            <summary>
              <ShoppingBag size={18} aria-hidden="true" />
              <div>
                <h3>Shopping &amp; Local Markets</h3>
                <small>Markets, regional crafts &amp; souvenirs</small>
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
              {aiGuide?.markets?.length ? (
                <div className="ts-guide-pills-grid">
                  {aiGuide.markets.map((m) => (
                    <div className="ts-guide-subcard" key={m.name}>
                      <b>{m.name}</b>
                      <p>{m.specialty}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p>
                  Use <b>Explore → Shopping</b> above for nearby verified bazaars and shopping streets in {city}. Carry small denominations for neighborhood artisan stalls.
                </p>
              )}
            </div>
          </details>

          <details id="tg-safety" className="ts-guide-card">
            <summary>
              <ShieldAlert size={18} aria-hidden="true" />
              <div>
                <h3>Local Rules &amp; Safety</h3>
                <small>Photography signage, dress codes &amp; legal precautions</small>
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
              {aiGuide?.rules?.length ? (
                <ul className="ts-guide-list">
                  {aiGuide.rules.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              ) : (
                <ul className="ts-guide-list">
                  <li>Obey on-site no-flash and restricted photography notices at museums and active places of worship.</li>
                  <li>Verify local drone, transit-card, and customs restrictions through official government portals before departure.</li>
                  <li>Keep offline copies of passport, hotel confirmation, and insurance in TripSphere Offline PDF.</li>
                </ul>
              )}
              <span className="ts-source-note">Always verify local statutes and restricted-zone rules with official notices.</span>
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
                <small>Airport transit, SIM/eSIM, currency, power &amp; forecast packing</small>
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
                <li><b>Arrival &amp; Transit Card:</b> Pick up a reloadable metro/transit smartcard or prebook official airport express transfer inside the arrivals hall before boarding ride-hails.</li>
                <li><b>SIM &amp; Connectivity:</b> Activate a regional eSIM or airport counter data SIM on landing so offline maps, rail timetables, and emergency dialing stay active.</li>
                {packingList.map((item, i) => <li key={i}>{item}</li>)}
                {countryFacts && (
                  <>
                    <li><b>Currency &amp; Payments:</b> {countryFacts.currency} — notify your bank for international cards and carry modest cash for small stalls and transit kiosks.</li>
                    <li><b>Power &amp; Plugs:</b> {countryFacts.plug} — pack a universal surge-protected adapter if travelling internationally.</li>
                  </>
                )}
              </ul>
            </div>
          </details>

          <details id="tg-gems" className="ts-guide-card">
            <summary>
              <Compass size={18} aria-hidden="true" />
              <div>
                <h3>Hidden Gems &amp; Experiences</h3>
                <small>Quiet viewpoints, local walks &amp; golden-hour stops</small>
              </div>
              <button
                type="button"
                className={`ts-bookmark-btn${bookmarks.includes('tg-gems') ? ' saved' : ''}`}
                aria-label="Bookmark Hidden Gems"
                onClick={(e) => {
                  e.preventDefault();
                  toggleBookmark('tg-gems');
                }}
              >
                <Bookmark size={15} fill={bookmarks.includes('tg-gems') ? 'currentColor' : 'none'} />
              </button>
            </summary>
            <div className="ts-guide-body">
              {aiGuide?.hiddenGems?.length ? (
                <div className="ts-guide-pills-grid">
                  {aiGuide.hiddenGems.map((g) => (
                    <div className="ts-guide-subcard" key={g.name}>
                      <b>{g.name}</b>
                      <p>{g.why}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p>
                  Pair early morning walks around residential historic quarters with local parks in <b>Explore → Parks</b> for unhurried views away from peak crowds.
                </p>
              )}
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
              <div ref={mapContainerRef} className="ts-guide-leaflet" />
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
                <h4>Ask {city} Guide</h4>
                <small>Grounded in itinerary, forecast &amp; verified facts</small>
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
              {chatBusy && <div className="ts-guide-msg is-assistant"><p>Checking destination notes…</p></div>}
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
                placeholder={`Ask anything about ${city}…`}
                aria-label={`Ask travel guide question about ${city}`}
              />
              <button type="submit" disabled={chatBusy || !chatInput.trim()} aria-label="Send question">
                <Send size={15} aria-hidden="true" />
              </button>
            </form>
          </div>
        </aside>
      </div>
    </section>
  );
}
