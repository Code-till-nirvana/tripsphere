import { useMemo, useState } from 'react';
import {
  Activity, Baby, BriefcaseBusiness, CalendarDays, ChevronRight, Clapperboard,
  Coffee, Drama, Dumbbell, ExternalLink, FerrisWheel, GraduationCap, Heart,
  Music, Palette, PartyPopper, Search, SlidersHorizontal, Sparkles, Utensils,
} from 'lucide-react';
import './LiveEvents.css';

const CATEGORIES = [
  { id: 'all', label: 'All ideas', icon: Sparkles },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'comedy', label: 'Comedy', icon: Drama },
  { id: 'arts', label: 'Arts & culture', icon: Palette },
  { id: 'exhibitions', label: 'Exhibitions', icon: Clapperboard },
  { id: 'dance', label: 'Dance & parties', icon: PartyPopper },
  { id: 'festivals', label: 'Festivals', icon: FerrisWheel },
  { id: 'sports', label: 'Sports', icon: Dumbbell },
  { id: 'theatre', label: 'Theatre', icon: Drama },
  { id: 'workshops', label: 'Workshops', icon: GraduationCap },
  { id: 'food', label: 'Food & drink', icon: Utensils },
  { id: 'business', label: 'Business', icon: BriefcaseBusiness },
  { id: 'family', label: 'Family', icon: Baby },
  { id: 'nightlife', label: 'Nightlife', icon: Heart },
  { id: 'performances', label: 'Performances', icon: Activity },
];

// This is a local discovery guide, not a fabricated feed of dated events.
// Its links search for current listings only when a traveller chooses a card.
const GUIDES = [
  { category: 'music', title: 'Concerts & live music', description: 'Look for touring artists, local gigs, acoustic sets and live bands.', query: 'concerts live music gigs' },
  { category: 'music', title: 'Music festivals & sessions', description: 'Browse festival dates, listening sessions and classical performances.', query: 'music festivals classical live sessions' },
  { category: 'comedy', title: 'Stand-up & improv', description: 'Find comedy clubs, stand-up line-ups and improv shows.', query: 'stand up comedy improv shows' },
  { category: 'comedy', title: 'Comedy nights', description: 'Check smaller venues for open mics and late comedy sets.', query: 'comedy night open mic' },
  { category: 'arts', title: 'Art, craft & culture', description: 'Explore cultural programmes, gallery events and creative showcases.', query: 'art culture gallery events' },
  { category: 'arts', title: 'Heritage & local culture', description: 'Find talks, walks and events hosted by local cultural spaces.', query: 'heritage cultural events walks' },
  { category: 'exhibitions', title: 'Exhibitions & galleries', description: 'Search current art, photography, science and museum exhibitions.', query: 'exhibitions art gallery museum' },
  { category: 'exhibitions', title: 'Fairs, expos & pop-ups', description: 'Look for trade fairs, design markets and temporary showcases.', query: 'expo fair pop up exhibition' },
  { category: 'dance', title: 'Dance shows & classes', description: 'Browse dance performances, social dancing and drop-in classes.', query: 'dance show dance class' },
  { category: 'dance', title: 'DJ nights & parties', description: 'Check venue listings for DJ sets, club nights and social parties.', query: 'DJ night club party' },
  { category: 'festivals', title: 'Local festivals & fairs', description: 'Find seasonal fairs, city celebrations and community festivals.', query: 'local festival fair city celebration' },
  { category: 'festivals', title: 'Food & cultural festivals', description: 'Browse public celebrations, cultural programmes and food festivals.', query: 'food cultural festival' },
  { category: 'sports', title: 'Matches & live sport', description: 'Check fixtures and venue schedules for live sport in the area.', query: 'live sports match fixtures' },
  { category: 'sports', title: 'Runs & outdoor events', description: 'Look for public runs, cycling events and outdoor activities.', query: 'marathon run cycling outdoor event' },
  { category: 'theatre', title: 'Plays & theatre', description: 'Browse stage plays, musicals and productions at local theatres.', query: 'theatre play musical' },
  { category: 'theatre', title: 'Local stage performances', description: 'Look for dance, drama and community stage productions.', query: 'stage performance drama show' },
  { category: 'workshops', title: 'Creative workshops', description: 'Find short classes in art, crafts, cooking and photography.', query: 'creative workshop art craft cooking' },
  { category: 'workshops', title: 'Talks & learning sessions', description: 'Browse public talks, demonstrations and beginner-friendly classes.', query: 'public talk class learning session' },
  { category: 'food', title: 'Food walks & tastings', description: 'Search for guided food walks, tasting menus and local pop-ups.', query: 'food walk tasting pop up' },
  { category: 'food', title: 'Markets & cooking events', description: 'Look for food markets, cooking classes and community dinners.', query: 'food market cooking class dinner' },
  { category: 'business', title: 'Meetups & networking', description: 'Find public professional meetups and networking sessions.', query: 'business meetup networking' },
  { category: 'business', title: 'Conferences & talks', description: 'Search for conferences, public lectures and industry events.', query: 'conference public lecture industry event' },
  { category: 'family', title: 'Family days out', description: 'Browse family-friendly shows, museum activities and local outings.', query: 'family friendly event museum activities' },
  { category: 'family', title: 'Kids’ shows & activities', description: 'Check current listings for children’s performances and workshops.', query: 'kids children show workshop activities' },
  { category: 'nightlife', title: 'Bars & late-night events', description: 'Explore live venue calendars for evening events and club nights.', query: 'nightlife bar event club night' },
  { category: 'nightlife', title: 'Social nights', description: 'Find quiz nights, themed evenings and casual gatherings.', query: 'quiz night themed social event' },
  { category: 'performances', title: 'Live shows', description: 'Browse concerts, stage acts and other scheduled performances.', query: 'live show performance tickets' },
  { category: 'performances', title: 'Dance & music on stage', description: 'Look for touring productions and local stage programmes.', query: 'dance music stage performance' },
];

function toDateLabel(value) {
  if (!value) return '';
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getSearchWindow(mode, startDate, endDate, tripDays) {
  if (mode === 'trip') {
    if (startDate) {
      let finalDate = endDate;
      if (!finalDate && tripDays > 1) {
        const calculated = new Date(`${startDate}T12:00:00`);
        calculated.setDate(calculated.getDate() + tripDays - 1);
        finalDate = `${calculated.getFullYear()}-${String(calculated.getMonth() + 1).padStart(2, '0')}-${String(calculated.getDate()).padStart(2, '0')}`;
      }
      return finalDate && finalDate !== startDate ? `${toDateLabel(startDate)} to ${toDateLabel(finalDate)}` : toDateLabel(startDate);
    }
    return 'my trip dates';
  }
  const today = new Date();
  const format = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  if (mode === 'today') return toDateLabel(format(today));
  const day = today.getDay();
  const saturday = new Date(today);
  saturday.setDate(today.getDate() + (day === 6 ? 0 : day === 0 ? -1 : 6 - day));
  const sunday = new Date(saturday);
  sunday.setDate(saturday.getDate() + 1);
  return `${toDateLabel(format(saturday))} to ${toDateLabel(format(sunday))}`;
}

function searchUrl({ guide, city, categoryLabel, windowLabel, query }) {
  const terms = query.trim() || `${guide?.query || categoryLabel || 'local events'} ${city}`;
  const withPlace = `${terms} in ${city}${windowLabel && windowLabel !== 'my trip dates' ? ` ${windowLabel}` : ''} events tickets`;
  return `https://www.google.com/search?q=${encodeURIComponent(withPlace)}`;
}

export default function LiveEvents({ trip }) {
  const location = trip?.userSelection?.location;
  const city = location?.label || 'your destination';
  const cityName = city.split(',')[0]?.trim() || 'your destination';
  const startDate = trip?.userSelection?.startDate;
  const endDate = trip?.userSelection?.endDate;
  const tripDays = Number(trip?.userSelection?.noOfDays) || trip?.tripData?.itinerary?.length || 1;
  const [category, setCategory] = useState('all');
  const [dateMode, setDateMode] = useState('trip');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const windowLabel = getSearchWindow(dateMode, startDate, endDate, tripDays);

  const guides = useMemo(() => {
    const term = submittedQuery.trim().toLocaleLowerCase();
    const matches = GUIDES.filter((guide) => category === 'all' || guide.category === category)
      .filter((guide) => !term || `${guide.title} ${guide.description} ${guide.query} ${guide.category}`.toLocaleLowerCase().includes(term));
    return category === 'all' && !term ? matches.slice(0, 6) : matches;
  }, [category, submittedQuery]);

  const activeCategory = CATEGORIES.find((item) => item.id === category) || CATEGORIES[0];
  const clearSearch = () => { setQuery(''); setSubmittedQuery(''); };
  const submitSearch = (event) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
  };

  return (
    <section className="section-block offline-events" aria-labelledby="offline-events-title">
      <div className="section-title offline-events-heading">
        <div>
          <div className="section-kicker"><Sparkles size={13} /> LIVE EXPERIENCES</div>
          <h2 id="offline-events-title">Find things to do in {cityName}</h2>
          <span>Choose an idea, then check current dates and tickets with event organisers.</span>
        </div>
        <div className="offline-events-mode"><span className="offline-events-mode-dot" /> No API needed</div>
      </div>

      <div className="offline-events-panel">
        <form className="offline-events-search" onSubmit={submitSearch} role="search">
          <Search size={18} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={`Search experience ideas in ${cityName}`} placeholder={`Search ideas in ${cityName} — music, food, theatre...`} />
          {query && <button type="button" className="offline-events-clear" onClick={clearSearch} aria-label="Clear search">×</button>}
          <button type="submit" className="offline-events-search-button"><Search size={14} /> Find ideas</button>
        </form>

        <div className="offline-events-label"><SlidersHorizontal size={13} /> Explore by category</div>
        <div className="offline-events-categories" role="group" aria-label="Event idea categories">
          {CATEGORIES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={category === id ? 'active' : ''} aria-pressed={category === id} onClick={() => setCategory(id)}>
              <Icon size={14} />{label}
            </button>
          ))}
        </div>

        <div className="offline-events-dates" role="group" aria-label="Date range for provider searches">
          <span>Search dates</span>
          <button type="button" className={dateMode === 'trip' ? 'active' : ''} aria-pressed={dateMode === 'trip'} onClick={() => setDateMode('trip')}>My trip {startDate ? `· ${windowLabel}` : 'dates'}</button>
          <button type="button" className={dateMode === 'today' ? 'active' : ''} aria-pressed={dateMode === 'today'} onClick={() => setDateMode('today')}>Today</button>
          <button type="button" className={dateMode === 'weekend' ? 'active' : ''} aria-pressed={dateMode === 'weekend'} onClick={() => setDateMode('weekend')}>This weekend</button>
        </div>
      </div>

      <div className="offline-events-results-heading">
        <div>
          <span className="offline-events-overline">{submittedQuery ? 'YOUR SEARCH' : category === 'all' ? 'START WITH AN IDEA' : 'CATEGORY GUIDE'}</span>
          <h3>{submittedQuery ? `Ideas matching “${submittedQuery}”` : `${activeCategory.label} in ${cityName}`}</h3>
          <p>{guides.length ? `${guides.length} curated ${guides.length === 1 ? 'search guide' : 'search guides'} · ${windowLabel}` : 'No guide matches that phrase.'}</p>
        </div>
        {submittedQuery && <button type="button" className="offline-events-reset" onClick={clearSearch}>Clear search</button>}
      </div>

      {guides.length ? (
        <div className="offline-experience-grid">
          {guides.map((guide, index) => {
            const categoryInfo = CATEGORIES.find((item) => item.id === guide.category);
            const Icon = categoryInfo?.icon || Coffee;
            const categoryName = categoryInfo?.label || 'Local experiences';
            return (
              <article className={`offline-experience-card tone-${index % 4}`} key={`${guide.category}-${guide.title}`}>
                <div className="offline-experience-art"><span className="offline-experience-icon"><Icon size={21} /></span><span className="offline-experience-mark">{String(index + 1).padStart(2, '0')}</span><span className="offline-experience-art-label">DISCOVERY GUIDE</span></div>
                <div className="offline-experience-body">
                  <span className="offline-experience-category">{categoryName}</span>
                  <h4>{guide.title}</h4>
                  <p>{guide.description}</p>
                  <div className="offline-experience-meta"><CalendarDays size={14} /><span>Check current listings · {windowLabel}</span></div>
                  <a href={searchUrl({ guide, city, categoryLabel: categoryName, windowLabel, query: submittedQuery })} target="_blank" rel="noopener noreferrer" className="offline-experience-link">
                    Search current events <ExternalLink size={14} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="offline-events-empty">
          <span className="offline-events-empty-icon"><Search size={19} /></span>
          <div><b>No guide matches “{submittedQuery}”.</b><p>Search the web for current listings with this phrase and your destination.</p></div>
          <a href={searchUrl({ city, categoryLabel: activeCategory.label, windowLabel, query: submittedQuery })} target="_blank" rel="noopener noreferrer">Search the web <ChevronRight size={15} /></a>
        </div>
      )}

      <div className="offline-events-note"><CalendarDays size={16} /><div><b>About these results</b><span>TripSphere does not invent event names, prices, venues or dates. These are category-based search guides; the button opens a live web search for {cityName} and the selected date range.</span></div></div>
    </section>
  );
}

