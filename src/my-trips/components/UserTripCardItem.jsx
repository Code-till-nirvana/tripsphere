/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, MapPin, Trash2, Check } from 'lucide-react';
import { getDestinationImage } from '@/service/ImageService';

const CITY_CURATED_FALLBACKS = [
  [/tokyo|japan/i, 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80'],
  [/kyoto/i, 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80'],
  [/paris|france/i, 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=900&q=80'],
  [/jaipur/i, 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=900&q=80'],
  [/delhi/i, 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=900&q=80'],
  [/dubai/i, 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=80'],
  [/london/i, 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=900&q=80'],
  [/rome|italy/i, 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=900&q=80'],
  [/switzerland|zermatt|zurich/i, 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=900&q=80'],
  [/bali|indonesia/i, 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=900&q=80'],
];

function fallbackForDestination(label) {
  const hit = CITY_CURATED_FALLBACKS.find(([rx]) => rx.test(label || ''));
  return hit ? hit[1] : '/trip-fallback.svg';
}

export default function UserTripCardItem({
  trip,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onDelete,
}) {
  const destination = trip?.userSelection?.location?.label || '';
  const [photo, setPhoto] = useState(() => fallbackForDestination(destination));

  useEffect(() => {
    let active = true;
    (async () => {
      const img = await getDestinationImage(destination);
      if (active && img) setPhoto(img);
    })();
    return () => {
      active = false;
    };
  }, [destination]);

  const cityTitle = destination.split(',')[0] || 'Saved Trip';

  const cardContent = (
    <>
      <img
        src={photo}
        alt={cityTitle}
        loading="lazy"
        onError={() => setPhoto('/trip-fallback.svg')}
      />
      <div className="my-trip-overlay">
        <span>
          <CalendarDays size={13} aria-hidden="true" /> {trip?.userSelection?.noOfDays || '—'} days
        </span>
        <span className="my-trip-open" aria-hidden="true">
          <ArrowUpRight size={16} />
        </span>
      </div>
      {selectionMode && (
        <button
          type="button"
          className={`trip-select-toggle ${selected ? 'selected' : ''}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleSelect?.(trip.id);
          }}
          aria-label={selected ? 'Deselect trip' : 'Select trip'}
        >
          {selected ? <Check size={16} /> : null}
        </button>
      )}
      <div className="my-trip-body">
        <span>
          <MapPin size={13} aria-hidden="true" /> {cityTitle}
        </span>
        <h3>{cityTitle}</h3>
        <p>
          {trip?.userSelection?.traveler || 'traveller'} · {trip?.userSelection?.noOfDays || '—'} day plan
        </p>
      </div>
      {!selectionMode && (
        <button
          type="button"
          className="trip-delete-btn"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDelete?.(trip);
          }}
          aria-label={`Delete ${cityTitle} trip`}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      )}
    </>
  );

  if (selectionMode) {
    return (
      <article className={`my-trip-card ${selected ? 'trip-selected' : ''}`}>{cardContent}</article>
    );
  }
  return (
    <Link to={`/view-trip/${trip?.id}`} className="my-trip-card">
      {cardContent}
    </Link>
  );
}
