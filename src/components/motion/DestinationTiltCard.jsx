/* eslint-disable react/prop-types */
import { useRef } from 'react';
import { ArrowUpRight, Clock, Compass } from 'lucide-react';
import SkeletonImage from '@/components/custom/SkeletonImage';

export default function DestinationTiltCard({ item, onSelect }) {
  const cardRef = useRef(null);

  const handleMove = (e) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      return;
    }
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = ((x - 0.5) * 14).toFixed(2);
    const rx = ((0.5 - y) * 12).toFixed(2);
    card.style.setProperty('--rx', `${rx}deg`);
    card.style.setProperty('--ry', `${ry}deg`);
    card.style.setProperty('--px', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--py', `${(y * 100).toFixed(1)}%`);
  };

  const handleLeave = () => {
    const card = cardRef.current;
    if (!card) return;
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--px', '50%');
    card.style.setProperty('--py', '50%');
  };

  return (
    <article
      ref={cardRef}
      className="ts-tilt-card"
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      data-cursor="Explore"
    >
      <div className="ts-tilt-media">
        <SkeletonImage src={item.image} alt={`${item.city}, ${item.country}`} loading="lazy" />
        <div className="ts-tilt-scrim" />
        <div className="ts-tilt-sheen" />
        <span className="ts-tilt-badge">
          <Compass size={13} aria-hidden="true" /> {item.country}
        </span>
      </div>
      <div className="ts-tilt-body">
        <div className="ts-tilt-head">
          <div>
            <h3>
              <button
                type="button"
                className="ts-tilt-trigger"
                onClick={() => onSelect?.(item)}
              >
                {item.city}
              </button>
            </h3>
            <small>{item.subtitle}</small>
          </div>
          <span className="ts-tilt-arrow" aria-hidden="true">
            <ArrowUpRight size={16} />
          </span>
        </div>
        <div className="ts-tilt-meta">
          <span>
            <Clock size={13} aria-hidden="true" /> {item.duration}
          </span>
          <b>{item.highlight}</b>
        </div>
      </div>
    </article>
  );
}
