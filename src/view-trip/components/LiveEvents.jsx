/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import {
  Activity, Baby, CalendarDays, CheckCircle2, Clapperboard, ExternalLink,
  FerrisWheel, Music, Palette, PartyPopper, RefreshCw, Search, Sparkles,
  Trophy, Utensils, MapPin,
} from 'lucide-react';
import { getLiveEvents } from '@/service/TravelApi';
import { selectIllustrativeVisual } from '@/service/IllustrativeFallback';
import './LiveEvents.css';

const CATEGORIES = [
  { id: 'all', label: 'All events', icon: Sparkles },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'comedy', label: 'Comedy', icon: Clapperboard },
  { id: 'arts', label: 'Arts & culture', icon: Palette },
  { id: 'exhibitions', label: 'Exhibitions', icon: Clapperboard },
  { id: 'dance', label: 'Dance & parties', icon: PartyPopper },
  { id: 'festivals', label: 'Festivals', icon: FerrisWheel },
  { id: 'sports', label: 'Sports', icon: Trophy },
  { id: 'theatre', label: 'Theatre', icon: Activity },
  { id: 'workshops', label: 'Workshops', icon: Activity },
  { id: 'food', label: 'Food & drink', icon: Utensils },
  { id: 'business', label: 'Business', icon: Activity },
  { id: 'family', label: 'Family', icon: Baby },
  { id: 'other', label: 'Other', icon: Sparkles },
];

function localToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function tripEndDate(selection, days) {
  if (selection.endDate) return String(selection.endDate).slice(0, 10);
  const start = selection.startDate ? new Date(`${selection.startDate}T12:00:00`) : new Date(`${localToday()}T12:00:00`);
  start.setDate(start.getDate() + Math.max(1, days) - 1);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatEventDates(event) {
  if (event.duration) return event.duration;
  if (event.endDate && event.endDate !== event.date) {
    return `${formatDate(event.date)} – ${formatDate(event.endDate)}`;
  }
  const dates = Array.isArray(event.dates) && event.dates.length
    ? event.dates
    : [{ date: event.date, time: event.time }];
  return [...new Map(dates.map((item) => [`${item.date}|${item.time || ''}`, item])).values()]
    .map((item) => `${formatDate(item.date)}${item.time && item.time !== 'Time TBA' ? ` · ${item.time}` : ''}`)
    .join(' · ');
}

function EventCard({ event }) {
  const [imageFailed, setImageFailed] = useState(false);
  const category = CATEGORIES.find((item) => item.id === event.category)?.label || event.category || 'Local event';
  const illustrative = selectIllustrativeVisual({
    name: event.name,
    category: event.category,
    details: event.description,
    kind: 'event',
  });
  const hasRealImage = Boolean(event.image) && !imageFailed;
  return (
    <article className="event-card live-event-card">
      <div className="live-event-image-wrap">
        {hasRealImage ? (
          <img
            src={event.image}
            alt={`${event.name} event banner`}
            width={480}
            height={300}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <img
            src={illustrative.src}
            alt={`Illustrative AI artwork representing ${event.name}`}
            width={480}
            height={300}
            loading="lazy"
            decoding="async"
          />
        )}
        <span className="live-event-source">
          {hasRealImage ? event.source : `AI Illustration · ${event.source}`}
        </span>
      </div>
      <div className="event-body">
        <span className="event-category">{category}</span>
        <h3>{event.name}</h3>
        <p><CalendarDays size={13} /> {formatEventDates(event)}</p>
        {event.venue && <p><MapPin size={13} /> {event.venue}</p>}
        {event.description && <p className="live-event-description">{event.description}</p>}
        {event.whyVisit && <p className="live-event-description"><strong>Why visit:</strong> {event.whyVisit}</p>}
        <div className="event-bottom">
          <b>{event.price || 'See ticket details'}</b>
          <a href={event.url} target="_blank" rel="noopener noreferrer">Event details <ExternalLink size={12} /></a>
        </div>
      </div>
    </article>
  );
}

export default function LiveEvents({ trip }) {
  const selection = trip?.userSelection || {};
  const location = selection.location;
  const city = typeof location === 'string' ? location : location?.label || '';
  const cityName = city.split(',')[0]?.trim() || 'your destination';
  const days = Number(selection.noOfDays) || trip?.tripData?.itinerary?.length || 1;
  const startDate = selection.startDate || localToday();
  const endDate = tripEndDate(selection, days);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
  const [visibleCount, setVisibleCount] = useState(15);
  const [data, setData] = useState({ events: [], providers: [], message: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getLiveEvents({ city, startDate, endDate, force: refreshToken > 0 })
      .then((result) => { if (active) setData(result || { events: [], providers: [], message: '' }); })
      .catch(() => { if (active) setData({ events: [], providers: [], message: 'Event sources are temporarily unavailable. Please try Refresh.' }); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [city, startDate, endDate, refreshToken]);

  useEffect(() => setVisibleCount(15), [city, startDate, endDate, category, submittedQuery]);

  const submitSearch = (event) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
  };
  const clearSearch = () => {
    setQuery('');
    setSubmittedQuery('');
  };
  const filteredEvents = (data.events || []).filter((event) => {
    const categoryMatches = category === 'all' || event.category === category;
    const terms = submittedQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const text = [event.name, event.category, event.venue, event.description, event.source].join(' ').toLowerCase();
    return categoryMatches && terms.every((term) => text.includes(term));
  });
  const visibleEvents = filteredEvents.slice(0, visibleCount);
  const providerNames = [...new Set(filteredEvents.flatMap((event) => event.sources || [event.source]).filter(Boolean))];
  const checkedProviders = [...new Set((data.providers || []).filter((provider) => provider.ok).map((provider) => provider.name))];
  const unavailableProviders = (data.providers || []).filter((provider) => !provider.ok).map((provider) => provider.name);
  const sourceStatus = loading
    ? 'Checking live event sources…'
    : [
      checkedProviders.length ? `Sources checked: ${checkedProviders.join(', ')}` : '',
      unavailableProviders.length ? `Unavailable right now: ${unavailableProviders.join(', ')}` : '',
    ].filter(Boolean).join(' · ') || 'No event source returned a dated listing for this trip.';
  const dateLabel = `${formatDate(startDate)}${endDate !== startDate ? ` – ${formatDate(endDate)}` : ''}`;

  return (
    <section className="section-block events-section live-events-section" aria-labelledby="live-events-title">
      <div className="section-title events-title-row">
        <div>
          <div className="section-kicker"><Sparkles size={13} /> LIVE LOCAL EVENTS</div>
          <h2 id="live-events-title">What&apos;s happening in {cityName}?</h2>
          <span>Real event listings during your trip, collected across local ticketing and event sites.</span>
        </div>
        <button type="button" className="small-btn live-events-refresh" onClick={() => setRefreshToken((value) => value + 1)} disabled={loading}>
          <RefreshCw size={13} className={loading ? 'live-refresh-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="event-discovery-shell live-events-shell">
        <div className="live-events-trip-summary">
          <span className="live-events-city"><MapPin size={16} /> {cityName}</span>
          <span className="live-events-date-range"><CalendarDays size={15} /> {dateLabel}</span>
          <span className="live-events-source-caption">{sourceStatus}</span>
        </div>

        <form className="event-searchbar" onSubmit={submitSearch} role="search">
          <Search size={17} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={`Search events in ${cityName}`} placeholder={`Search events in ${cityName} — music, comedy, food...`} />
          {query && <button type="button" className="event-search-clear" onClick={clearSearch} aria-label="Clear event search">×</button>}
          <button type="submit" className="event-search-submit"><Search size={14} /> Search</button>
        </form>

        <div className="event-filter-label"><Sparkles size={13} /> Explore categories</div>
        <div className="event-category-scroller" role="group" aria-label="Filter live events by category">
          {CATEGORIES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={`event-category-chip ${category === id ? 'active' : ''}`} aria-pressed={category === id} onClick={() => setCategory(id)}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="events-results-heading">
        <div>
          <b>{submittedQuery ? `Events matching “${submittedQuery}”` : `${CATEGORIES.find((item) => item.id === category)?.label || 'Events'} in ${cityName}`}</b>
          <span>{loading ? 'Checking current listings…' : `${filteredEvents.length} event${filteredEvents.length === 1 ? '' : 's'} · ${dateLabel}`}</span>
        </div>
        {!loading && providerNames.length > 0 && <small><CheckCircle2 size={12} /> From {providerNames.join(', ')}</small>}
      </div>

      {loading ? (
        <div className="events-grid live-event-skeletons" aria-label="Loading events">
          {[0, 1, 2].map((index) => <div className="event-card skeleton-card" key={index}><div /><div className="event-body"><div className="skeleton-line short" /><div className="skeleton-line" /><div className="skeleton-line medium" /></div></div>)}
        </div>
      ) : filteredEvents.length ? (
        <>
          <div className="events-grid live-events-grid">{visibleEvents.map((event) => <EventCard key={event.id} event={event} />)}</div>
          {(filteredEvents.length > 15 || visibleCount > 15) && (
            <div className="live-events-pagination">
              {visibleCount < filteredEvents.length && <button type="button" onClick={() => setVisibleCount((count) => Math.min(count + 15, filteredEvents.length))}>View more ({filteredEvents.length - visibleCount} remaining)</button>}
              {visibleCount > 15 && <button type="button" className="secondary" onClick={() => setVisibleCount(15)}>Show fewer</button>}
            </div>
          )}
        </>
      ) : (
        <div className="event-smart-empty live-events-empty">
          <CalendarDays size={21} />
          <div>
            <b>No verified listings found for these dates.</b>
            <span>{data.message || 'Try another category or search term. Listings are only shown when the source provides a verifiable event date.'}</span>
          </div>
        </div>
      )}

      {!loading && <p className="live-events-note">Dates and listings are checked against the saved trip window. Similar listings across sources are combined to avoid duplicates. Confirm ticket availability on the event page before booking.</p>}
    </section>
  );
}

