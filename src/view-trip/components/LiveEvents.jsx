import { useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, ExternalLink, MapPin } from 'lucide-react';
import './LiveEvents.css';

const CATEGORIES = [
  { id: 'all', label: 'All events' },
  { id: 'music', label: 'Music' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'arts', label: 'Arts & culture' },
  { id: 'exhibitions', label: 'Exhibitions' },
  { id: 'dance', label: 'Dance & parties' },
  { id: 'festivals', label: 'Festivals' },
  { id: 'sports', label: 'Sports' },
  { id: 'theatre', label: 'Theatre' },
  { id: 'workshops', label: 'Workshops' },
  { id: 'food', label: 'Food & drink' },
];

const ALLEVENTS_CATEGORIES = {
  music: 'music',
  comedy: 'comedy',
  arts: 'art',
  exhibitions: 'exhibitions',
  dance: 'dance',
  festivals: 'festivals',
  sports: 'sports',
  theatre: 'theatre',
  workshops: 'workshops',
  food: 'food-drinks',
};

const ALLEVENTS_CITIES = {\n  delhi: 'new-delhi',\n  bengaluru: 'bangalore',\n  gurugram: 'gurgaon',\n};\n\nconst BMS_CITIES = {
  delhi: 'national-capital-region-ncr',
  'new delhi': 'national-capital-region-ncr',
  bengaluru: 'bengaluru',
  bangalore: 'bengaluru',
  gurugram: 'gurugram',
  gurgaon: 'gurugram',
};

function slugify(value = '') {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function getTripDates(trip) {
  const start = trip?.userSelection?.startDate;
  const end = trip?.userSelection?.endDate;
  if (!start) return '';
  const format = (date) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return end && end !== start ? `${format(start)} – ${format(end)}` : format(start);
}

function getProviderUrl(provider, city, category, startDate) {
  const citySlug = slugify(city.split(',')[0].trim());
  if (provider === 'bookmyshow') {
    const bmsCity = BMS_CITIES[citySlug.replace(/-/g, ' ')] || citySlug;
    return `https://in.bookmyshow.com/explore/events-${bmsCity}`;
  }

  const allEventsCity = ALLEVENTS_CITIES[citySlug] || citySlug;\n  const categorySlug = ALLEVENTS_CATEGORIES[category];
  const month = startDate
    ? new Date(startDate).toLocaleString('en', { month: 'long' }).toLowerCase()
    : 'all';
  const segment = categorySlug ? `${categorySlug}--${month}` : month;
  return `https://allevents.in/${citySlug}/${segment}#search`;
}

export default function LiveEvents({ trip }) {
  const location = trip?.userSelection?.location;
  const city = typeof location === 'string' ? location : location?.label || 'your destination';
  const cityName = city.split(',')[0]?.trim() || 'your destination';
  const tripDates = getTripDates(trip);
  const startDate = trip?.userSelection?.startDate;
  const [provider, setProvider] = useState('allevents');
  const [category, setCategory] = useState('all');

  const listingUrl = useMemo(
    () => getProviderUrl(provider, city, category, startDate),
    [provider, city, category, startDate],
  );

  return (
    <section className="section-block live-events-section" aria-labelledby="live-events-heading">
      <div className="section-title">
        <div>
          <div className="section-kicker">LIVE LOCAL LISTINGS</div>
          <h2 id="live-events-heading">Events in {cityName}</h2>
          <span>Browse current events and open the organiser’s details or tickets on the listing site.</span>
        </div>
      </div>

      <div className="live-events-browser">
        <div className="live-events-browser-head">
          <div className="live-events-location"><MapPin size={17} /><span>{cityName}</span>{tripDates && <span className="live-events-trip-date"><CalendarDays size={14} /> Trip dates: {tripDates}</span>}</div>
          <span className="live-events-source-note">Listings, prices and availability are provided by the event site.</span>
        </div>

        <div className="live-events-controls">
          <div className="live-events-source-switch" role="group" aria-label="Choose event listing site">
            <button type="button" className={provider === 'allevents' ? 'active' : ''} aria-pressed={provider === 'allevents'} onClick={() => setProvider('allevents')}>AllEvents</button>
            <button type="button" className={provider === 'bookmyshow' ? 'active' : ''} aria-pressed={provider === 'bookmyshow'} onClick={() => setProvider('bookmyshow')}>BookMyShow</button>
          </div>

          {provider === 'allevents' && (
            <div className="live-events-category-list" role="group" aria-label="Filter AllEvents listings by category">
              {CATEGORIES.map((item) => (
                <button key={item.id} type="button" className={category === item.id ? 'active' : ''} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.label}</button>
              ))}
            </div>
          )}
        </div>

        <div className="live-events-provider-card">
          <div className="live-events-provider-mark" aria-hidden="true">{provider === 'allevents' ? 'AE' : 'BMS'}</div>
          <div className="live-events-provider-copy">
            <strong>{provider === 'allevents' ? 'AllEvents' : 'BookMyShow'} listings for {cityName}</strong>
            <span>{provider === 'allevents'
              ? 'Use the live category, date and search filters on AllEvents to find events during your stay.'
              : 'Browse the live city listings and use BookMyShow’s category and date filters.'}</span>
          </div>
          <a className="live-events-open-link" href={listingUrl} target="_blank" rel="noopener noreferrer">
            Browse live events <ExternalLink size={15} /><ChevronRight size={15} />
          </a>
        </div>

        <p className="live-events-disclosure">Trip dates are shown for reference. Confirm the exact event date, venue, price and ticket availability on the provider before booking.</p>
      </div>
    </section>
  );
}
