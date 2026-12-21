/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  PlaneTakeoff,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { getDestinationImage } from '@/service/ImageService';
import { selectIllustrativeVisual } from '@/service/IllustrativeFallback';
import SkeletonImage from '@/components/custom/SkeletonImage';
import { formatTripDateRange, getTripBounds, getTripStatus } from './tripCommandUtils';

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
  [/goa/i, 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80'],
  [/russia|moscow/i, 'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&w=900&q=80'],
];

function presetForDestination(label) {
  const hit = CITY_CURATED_FALLBACKS.find(([rx]) => rx.test(label || ''));
  return hit ? hit[1] : '';
}

const STATUS_DISPLAY = {
  upcoming: 'Upcoming',
  ongoing: 'In Progress',
  completed: 'Completed',
  draft: 'Draft',
};

export default function UserTripCardItem({
  trip,
  viewMode = 'grid',
  isFeatured = false,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onDelete,
  onFeature,
}) {
  const destination = trip?.userSelection?.location?.label || '';
  const [photo, setPhoto] = useState(() => presetForDestination(destination));
  const [photoLoading, setPhotoLoading] = useState(() => !presetForDestination(destination) && Boolean(destination));

  useEffect(() => {
    const presetHit = CITY_CURATED_FALLBACKS.find(([rx]) => rx.test(destination || ''));
    if (presetHit) {
      setPhoto(presetHit[1]);
      setPhotoLoading(false);
      return undefined;
    }
    setPhoto('');
    setPhotoLoading(Boolean(destination));
    let active = true;
    (async () => {
      try {
        const img = await getDestinationImage(destination);
        if (active && img) setPhoto(img);
      } finally {
        if (active) setPhotoLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [destination]);

  const cityTitle = trip?.userSelection?.location?.city || destination.split(',')[0] || 'Saved Trip';
  const status = getTripStatus(trip);
  const { days } = getTripBounds(trip);
  const datesText = formatTripDateRange(trip);
  const travelers = trip?.userSelection?.traveler || 'Travelers';
  const fallbackVisual = selectIllustrativeVisual({ name: destination || cityTitle, kind: 'attraction' });

  const cardInner = (
    <>
      <div className="ts-trip-card-media">
        <SkeletonImage
          src={photo}
          fallbackSrc={fallbackVisual.src}
          resolving={photoLoading}
          variant="card"
          alt={cityTitle}
          fallbackAlt={`Illustrative artwork representing ${cityTitle}`}
          loading="lazy"
          onError={() => setPhoto('')}
        />
        <span className={`ts-trip-status-badge is-${status}`}>
          <PlaneTakeoff size={11} aria-hidden="true" />
          {STATUS_DISPLAY[status]}
        </span>
        {!selectionMode && (
          <div className="ts-trip-card-quick-tools">
            {onFeature && !isFeatured && (
              <button
                type="button"
                className="ts-trip-pin-btn"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onFeature(trip.id);
                }}
                title="Preview in Command Centre"
                aria-label={`Preview ${cityTitle} in Command Centre`}
              >
                <Star size={14} />
              </button>
            )}
            <button
              type="button"
              className="ts-trip-del-btn"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDelete?.(trip);
              }}
              aria-label={`Delete ${cityTitle} trip`}
              title="Delete trip"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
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
      </div>

      <div className="ts-trip-card-body">
        <div className="ts-trip-card-meta-col">
          <h3>{cityTitle}</h3>
          <p className="ts-trip-card-dates">
            <CalendarDays size={13} aria-hidden="true" />
            <span>{datesText}</span>
            <span className="tabular-nums">({days} {days === 1 ? 'Day' : 'Days'})</span>
          </p>
          <p className="ts-trip-card-travelers">
            <Users size={13} aria-hidden="true" />
            <span>{travelers}</span>
          </p>
        </div>

        <span className="ts-trip-card-go" aria-hidden="true">
          {viewMode === 'list' ? <ArrowUpRight size={17} /> : <ArrowRight size={16} />}
        </span>
      </div>
    </>
  );

  const classes = `ts-trip-cmd-card ${viewMode === 'list' ? 'is-list' : ''} ${
    isFeatured ? 'is-active-featured' : ''
  } ${selected ? 'trip-selected' : ''}`;

  if (selectionMode) {
    return (
      <article
        className={classes}
        onClick={() => onToggleSelect?.(trip.id)}
      >
        {cardInner}
      </article>
    );
  }

  return (
    <Link to={`/view-trip/${trip?.id}`} className={classes}>
      {cardInner}
    </Link>
  );
}
