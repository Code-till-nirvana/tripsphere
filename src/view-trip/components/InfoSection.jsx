/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, MapPin, Sparkles, Users, Clock3 } from 'lucide-react';
import { getDestinationImage } from '@/service/ImageService';

export default function InfoSection({ trip }) {
  const [photo, setPhoto] = useState('');
  const cardRef = useRef(null);
  const selection = trip?.userSelection || {};
  const destination = selection.location?.label || 'Your destination';
  const city = selection.location?.city || destination.split(',')[0];
  const days = Number(selection.noOfDays) || trip?.tripData?.itinerary?.length || 0;
  const startDate = selection.startDate ? new Date(`${selection.startDate}T12:00:00`) : null;
  const endDate =
    startDate && days
      ? new Date(new Date(startDate).setDate(startDate.getDate() + days - 1))
      : null;
  const dateLabel = startDate
    ? `${startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}${endDate && days > 1 ? ` – ${endDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}`
    : '';

  useEffect(() => {
    let active = true;
    (async () => {
      const img = await getDestinationImage(destination);
      if (active) setPhoto(img || '/trip-fallback.svg');
    })();
    return () => {
      active = false;
    };
  }, [destination]);

  const handleMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    el.style.setProperty('--info-rx', `${((0.5 - y) * 7).toFixed(2)}deg`);
    el.style.setProperty('--info-ry', `${((x - 0.5) * 9).toFixed(2)}deg`);
  };

  const handleLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--info-rx', '0deg');
    el.style.setProperty('--info-ry', '0deg');
  };

  return (
    <section
      className="info-banner ts-info-banner-3d"
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div ref={cardRef} className="destination-hero-image ts-hero-3d-frame">
        {photo && (
          <img
            src={photo}
            alt={`${destination} destination`}
            onError={() => setPhoto('/trip-fallback.svg')}
          />
        )}
        <div className="hero-image-shade" />
        <div className="ts-hero-floating-tag">
          <Sparkles size={13} aria-hidden="true" />
          <span>{city} Atlas</span>
        </div>
      </div>

      <div className="info-copy ts-info-copy">
        <div className="eyebrow dark-eyebrow">
          <Sparkles size={14} aria-hidden="true" /> YOUR CURATED JOURNEY
        </div>
        <h1>{city}</h1>
        <p>
          <MapPin size={15} aria-hidden="true" /> {destination}
        </p>
        <div className="pills">
          {dateLabel && (
            <span className="pill">
              <CalendarDays size={14} aria-hidden="true" />
              {dateLabel}
            </span>
          )}
          {days > 0 && (
            <span className="pill">
              <Clock3 size={14} aria-hidden="true" />
              {days} {days === 1 ? 'day' : 'days'}
            </span>
          )}
          {selection.traveler && (
            <span className="pill">
              <Users size={14} aria-hidden="true" />
              {selection.traveler?.label || selection.traveler}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
