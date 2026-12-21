/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Compass, ExternalLink, MapPin, Search, Utensils, Coffee, ShoppingBag, Trees, Landmark } from 'lucide-react';
import { discoverPlaces, isSafeTouristPlace } from '@/service/PlacesService';
import { getPlaceImageWithNearbyRecord } from '@/service/ImageService';
import { getCuratedExploreList } from '@/service/CuratedDestinationGuide';
import { selectIllustrativeVisual } from '@/service/IllustrativeFallback';
import SkeletonImage from '@/components/custom/SkeletonImage';

const CATEGORIES = [
  { label: 'Attractions', query: 'attractions', icon: Landmark },
  { label: 'Food', query: 'food', icon: Utensils },
  { label: 'Cafes', query: 'cafes', icon: Coffee },
  { label: 'Shopping', query: 'shopping', icon: ShoppingBag },
  { label: 'Parks', query: 'parks', icon: Trees },
];
function coords(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const [lat, lng] = value.split(',').map(Number);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  return value.lat !== undefined ? { lat: Number(value.lat), lng: Number(value.lng) } : null;
}

function DiscoveryPhoto({ photo, photoLoading = false, name, category = '', address = '' }) {
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); setCandidateIdx(0); }, [photo?.url]);
  const activeCandidate = photo?.candidates?.[candidateIdx];
  const imgSrc = activeCandidate?.url || (candidateIdx === 0 ? photo?.url : '');
  const imgSourceUrl = activeCandidate?.sourceUrl || photo?.sourceUrl;
  const illustrative = selectIllustrativeVisual({ name, category, details: address, kind: 'attraction' });
  const handleErr = () => {
    const nextIdx = (photo?.candidates || []).findIndex(
      (candidate, idx) => idx > candidateIdx && candidate?.url && candidate.url !== imgSrc,
    );
    if (nextIdx >= 0) {
      setCandidateIdx(nextIdx);
    } else {
      setFailed(true);
    }
  };
  return (
    <div className="discovery-photo-wrap">
      <SkeletonImage
        src={failed ? '' : imgSrc}
        fallbackSrc={illustrative.src}
        resolving={photoLoading}
        variant="card"
        alt={`${name} photo`}
        fallbackAlt={`Illustrative AI artwork representing ${name}`}
        loading="lazy"
        decoding="async"
        onError={handleErr}
      />
      {!photoLoading &&
        (imgSrc && !failed ? (
          <a className="discovery-photo-credit" href={imgSourceUrl} target="_blank" rel="noreferrer">
            {photo.nearby ? `Nearby photo: ${photo.title}` : 'Photo'} · {photo.creator || 'Wikimedia Commons'} · {photo.license?.name || 'Source'}
          </a>
        ) : (
          <span className="discovery-photo-credit is-illustrative">{illustrative.label}</span>
        ))}
    </div>
  );
}

export default function NeighborhoodDiscovery({ trip }) {
  const tripId = trip?.id;
  const itinerary = trip?.tripData?.itinerary || [];
  const [dayIndex, setDayIndex] = useState(0);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const day = itinerary[dayIndex] || itinerary[0];
  const first = day?.plan?.[0];
  const cityCenter = trip?.userSelection?.location?.location;
  const cityCenterLat = cityCenter?.lat;
  const cityCenterLng = cityCenter?.lng;
  const anchor = coords(first?.geo_coordinates) || cityCenter;
  const city = trip?.userSelection?.location?.city || trip?.userSelection?.location?.label?.split(',')[0] || 'your destination';

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const dayNames = new Set(
          (day?.plan || [])
            .map((p) => String(p?.place || '').toLowerCase().replace(/[^a-z0-9]/g, ''))
            .filter(Boolean)
        );
        const targetQuery = category.query === 'attractions' ? 'historic' : category.query;
        let rows = await discoverPlaces({ city, lat: anchor?.lat, lon: anchor?.lng, category: targetQuery, limit: 12 });
        if (category.query === 'attractions' && rows.length < 4) {
          const extra = await discoverPlaces({ city, lat: cityCenterLat ?? anchor?.lat, lon: cityCenterLng ?? anchor?.lng, category: 'attractions', limit: 12 });
          rows = [...rows, ...extra];
        }
        if (category.query === 'attractions' && rows.length < 3) {
          const scenic = await discoverPlaces({ city, lat: cityCenterLat, lon: cityCenterLng, category: 'viewpoints', limit: 10 });
          rows = [...rows, ...scenic];
        }
        if (rows.length < 3 && Number.isFinite(Number(cityCenterLat)) && Number.isFinite(Number(cityCenterLng)) && (cityCenterLat !== anchor?.lat || cityCenterLng !== anchor?.lng)) {
          const fallbackRows = await discoverPlaces({ city, lat: cityCenterLat, lon: cityCenterLng, category: targetQuery, limit: 12 });
          if (fallbackRows.length > rows.length) rows = fallbackRows;
        }
        const curatedFallback = getCuratedExploreList(city, category.query);
        const deduped = [];
        const seen = new Set();
        for (const r of [...curatedFallback, ...rows]) {
          if (!isSafeTouristPlace(r)) continue;
          const key = String(r?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!key || seen.has(key) || dayNames.has(key)) continue;
          seen.add(key);
          deduped.push(r);
        }
        const baseRows = deduped.length ? deduped : curatedFallback;
        // Render real place rows immediately; each exact, licensed image resolves in the background.
        const initial = baseRows.slice(0, 8).map((place) => ({ ...place, photo: null, photoLoading: true }));
        if (active) { setPlaces(initial); setLoading(false); }
        initial.forEach(async (place, index) => {
          const point = coords(place.geo_coordinates) || (Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lon)) ? { lat: Number(place.lat), lng: Number(place.lon) } : null);
          let photo = null;
          try {
            photo = await getPlaceImageWithNearbyRecord(place.name, city, place.address || '', 'attraction', point, `discovery-${tripId}-${dayIndex}-${category.query}-${place.id || place.name}`);
          } catch {
            photo = null;
          }
          if (active) {
            setPlaces((current) =>
              current.map((item, itemIndex) =>
                itemIndex === index ? { ...item, photo, photoLoading: false } : item,
              ),
            );
          }
        });
      } catch (error) {
        console.error('Local place discovery failed', error);
        if (active) { setPlaces([]); setLoading(false); }
      }
    })();
    return () => { active = false; };
  }, [dayIndex, category.query, category.label, city, day?.plan, anchor?.lat, anchor?.lng, cityCenterLat, cityCenterLng, tripId]);

  return <section className="section-block neighborhood-section">
    <div className="section-title"><div><div className="section-kicker"><Compass size={14} /> LOCAL DISCOVERY</div><h2>Explore around your destination</h2><span>Useful nearby places for your selected day and destination.</span></div></div>
    <div className="discovery-toolbar"><div className="day-tabs">{itinerary.map((item, index) => <button key={index} className={index === dayIndex ? 'active' : ''} onClick={() => setDayIndex(index)}>{item.day || `Day ${index + 1}`}</button>)}</div><div className="category-tabs">{CATEGORIES.map((item) => { const Icon = item.icon; return <button key={item.label} className={category.label === item.label ? 'active' : ''} onClick={() => setCategory(item)}><Icon size={14} />{item.label}</button>; })}</div></div>
    <div className="discovery-context"><MapPin size={15} /> Showing <b>{category.label.toLowerCase()}</b> around <b>{first?.place || city}</b></div>
    <div className="discovery-results-grid">
      {loading ? [1, 2, 3, 4].map((item) => <div className="discovery-card skeleton-card" key={item}><div /><div className="event-body"><div className="skeleton-line short" /><div className="skeleton-line" /></div></div>)
        : places.length ? places.map((place, index) => <article className="discovery-card" key={place.id || index}>
          <DiscoveryPhoto photo={place.photo} photoLoading={place.photoLoading} name={place.name} category={place.category} address={place.address} />
          <div className="discovery-body"><div className="discovery-number">{index + 1}</div><div><h3>{place.name}</h3><p>{place.address || city}</p><div className="discovery-meta">{place.rating ? `★ ${place.rating}` : 'Verified map place'} · {place.category}</div><a href={place.uri} target="_blank" rel="noreferrer" className="small-btn">Open in Maps <ExternalLink size={12} /></a></div></div>
        </article>)
        : <div className="discovery-empty"><Search size={20} /><div><b>No matching places found.</b><p>Try another category or open the destination in Maps for more places.</p></div></div>}
    </div>
  </section>;
}

