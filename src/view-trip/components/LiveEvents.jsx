import { useState } from 'react';
import {
  CalendarDays, Clapperboard, ExternalLink, FerrisWheel, Music,
  Palette, PartyPopper, Sparkles, Trophy, Utensils,
} from 'lucide-react';
import './LiveEvents.css';

const CATEGORIES = [
  { id: 'all', label: 'All events', icon: Sparkles, allEvents: '', bookMyShow: 'events' },
  { id: 'music', label: 'Music', icon: Music, allEvents: 'live-music', bookMyShow: 'music-shows' },
  { id: 'comedy', label: 'Comedy', icon: Clapperboard, allEvents: 'comedy', bookMyShow: 'comedy-shows' },
  { id: 'arts', label: 'Arts & culture', icon: Palette, allEvents: 'art', bookMyShow: 'arts-and-crafts' },
  { id: 'exhibitions', label: 'Exhibitions', icon: Clapperboard, allEvents: 'exhibitions', bookMyShow: 'exhibitions' },
  { id: 'dance', label: 'Dance & parties', icon: PartyPopper, allEvents: 'dance', bookMyShow: 'club-gigs' },
  { id: 'festivals', label: 'Festivals', icon: FerrisWheel, allEvents: 'festivals', bookMyShow: 'music-festivals' },
  { id: 'sports', label: 'Sports', icon: Trophy, allEvents: 'sports', bookMyShow: 'sports' },
  { id: 'food', label: 'Food & drink', icon: Utensils, allEvents: 'food-drinks', bookMyShow: 'food-and-drinks' },
];

const BOOKMYSHOW_CITIES = {
  delhi: 'delhi', 'new delhi': 'delhi', mumbai: 'mumbai', bengaluru: 'bengaluru', bangalore: 'bengaluru',
  gurugram: 'national-capital-region-ncr', gurgaon: 'national-capital-region-ncr', noida: 'national-capital-region-ncr',
  hyderabad: 'hyderabad', pune: 'pune', chennai: 'chennai', kolkata: 'kolkata', ahmedabad: 'ahmedabad', kochi: 'kochi',
};
const ALLEVENTS_CITIES = {
  delhi: 'new-delhi', 'new delhi': 'new-delhi', bengaluru: 'bangalore', bangalore: 'bangalore',
  gurugram: 'gurgaon', gurgaon: 'gurgaon', 'navi mumbai': 'navi-mumbai',
};

function slugify(value) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function dateRange(selection, days) {
  if (!selection.startDate) return 'Trip dates not set';
  const startDate = new Date(`${selection.startDate}T12:00:00`);
  if (Number.isNaN(startDate.getTime())) return 'Trip dates not set';
  const endDate = selection.endDate ? new Date(`${selection.endDate}T12:00:00`) : new Date(startDate);
  if (!selection.endDate && days > 1) endDate.setDate(endDate.getDate() + days - 1);
  const format = (date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${format(startDate)}${endDate > startDate ? ` – ${format(endDate)}` : ''}`;
}

function providerUrl(provider, cityName, category, startDate) {
  const categorySlug = category[provider];
  if (provider === 'allEvents') {
    const city = ALLEVENTS_CITIES[cityName.toLowerCase()] || slugify(cityName);
    const date = startDate ? new Date(`${startDate}T12:00:00`) : new Date();
    const month = (Number.isNaN(date.getTime()) ? new Date() : date)
      .toLocaleDateString('en-US', { month: 'long' }).toLowerCase();
    const route = categorySlug ? `${categorySlug}--${month}` : `${month}--${month}`;
    return `https://allevents.in/${city}/${route}`;
  }

  const citySlug = BOOKMYSHOW_CITIES[cityName.toLowerCase()] || '';
  if (!citySlug) return 'https://in.bookmyshow.com/explore/events';
  const page = `https://in.bookmyshow.com/explore/events-${citySlug}`;
  return `${page}?categories=${encodeURIComponent(categorySlug || 'events')}`;
}

export default function LiveEvents({ trip }) {
  const selection = trip?.userSelection || {};
  const cityLabel = selection.location?.label || 'your destination';
  const cityName = cityLabel.split(',')[0].trim();
  const days = Number(selection.noOfDays) || trip?.tripData?.itinerary?.length || 1;
  const tripDates = dateRange(selection, days);
  const [provider, setProvider] = useState('allEvents');
  const [categoryId, setCategoryId] = useState('all');
  const category = CATEGORIES.find((item) => item.id === categoryId) || CATEGORIES[0];

  const destinationKey = BOOKMYSHOW_CITIES[cityName.toLowerCase()];
  const href = providerUrl(provider, cityName, category, selection.startDate);
  const providerName = provider === 'allEvents' ? 'AllEvents' : 'BookMyShow';
  const providerDescription = provider === 'allEvents'
    ? 'Browse current event listings, dates, venues and organiser ticket links on AllEvents.'
    : 'Browse current event listings, show details, prices and booking links on BookMyShow.';
  const Icon = category.icon;

  return (
    <section className="section-block live-listings" aria-labelledby="live-listings-title">
      <div className="section-title live-listings-heading">
        <div>
          <div className="section-kicker"><Sparkles size={13} /> LIVE LOCAL LISTINGS</div>
          <h2 id="live-listings-title">Events in {cityName}</h2>
          <span>Find live listings for your destination and dates.</span>
        </div>
      </div>

      <div className="live-listings-panel">
        <div className="live-listings-summary">
          <div className="live-listing-place"><span>DESTINATION</span><strong>{cityName}</strong></div>
          <div className="live-listing-dates"><CalendarDays size={16} /><span>{tripDates}</span></div>
        </div>

        <div className="live-listings-filter-row">
          <span className="live-listings-filter-label">EVENTS</span>
          <div className="live-listings-categories" role="group" aria-label="Filter provider listings by category">
            {CATEGORIES.map(({ id, label, icon: CategoryIcon }) => (
              <button key={id} type="button" className={categoryId === id ? 'active' : ''} aria-pressed={categoryId === id} onClick={() => setCategoryId(id)}>
                <CategoryIcon size={14} />{label}
              </button>
            ))}
          </div>
        </div>

        <div className="live-listings-provider-row">
          <span className="live-listings-filter-label">LIVE LISTINGS FROM</span>
          <div className="live-listings-providers" role="tablist" aria-label="Choose an event listing provider">
            <button type="button" role="tab" aria-selected={provider === 'allEvents'} className={provider === 'allEvents' ? 'active' : ''} onClick={() => setProvider('allEvents')}>AllEvents</button>
            <button type="button" role="tab" aria-selected={provider === 'bookMyShow'} className={provider === 'bookMyShow' ? 'active' : ''} onClick={() => setProvider('bookMyShow')}>BookMyShow</button>
          </div>
        </div>

        <article className="live-provider-card" aria-live="polite">
          <div className="live-provider-icon"><Icon size={23} /></div>
          <div className="live-provider-copy">
            <span className="live-provider-eyebrow">{providerName} · {category.label}</span>
            <h3>{category.id === 'all' ? `All events in ${cityName}` : `${category.label} in ${cityName}`}</h3>
            <p>{providerDescription} Confirm event dates and availability with the provider.</p>
            {provider === 'bookMyShow' && !destinationKey && <small>BookMyShow may open its national events page for this destination.</small>}
          </div>
          <a className="live-provider-link" href={href} target="_blank" rel="noopener noreferrer">
            Browse {providerName} listings <ExternalLink size={15} />
          </a>
        </article>

        <p className="live-listings-note">Event details, images, availability and ticket booking are supplied live by {providerName} when you open its listings.</p>
      </div>
    </section>
  );
}

