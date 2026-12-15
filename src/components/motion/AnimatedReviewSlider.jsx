import '@/styles/home-below-fold.css';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BadgeCheck, ChevronLeft, ChevronRight, Quote, Star } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

const REVIEWS = [
  {
    id: 'r1',
    name: 'Aarav Mehta',
    location: 'Mumbai, India',
    rating: 5,
    heading: 'Zero repeated stops across 5 days',
    feedback:
      'TripSphere balanced forts, street food lanes, and quiet viewpoints without repeating a single museum or landmark.',
    verified: true,
    tripTag: 'Jaipur & Udaipur · 5 days',
  },
  {
    id: 'r2',
    name: 'Maya Sharma',
    location: 'Bengaluru, India',
    rating: 5,
    heading: 'Everything a first-time visitor needs',
    feedback:
      'The destination guide gave me local phrases, IC card essentials, and emergency contacts in one calm scrollable space.',
    verified: true,
    tripTag: 'Tokyo & Kyoto · 7 days',
  },
  {
    id: 'r3',
    name: 'Rohan Kapoor',
    location: 'New Delhi, India',
    rating: 5,
    heading: 'Honest flights vs rail comparison',
    feedback:
      'Seeing immediately why an overseas leg is flight-only while domestic hops compare rail, bus, and toll estimates saves hours.',
    verified: true,
    tripTag: 'Delhi → Mumbai → Goa',
  },
  {
    id: 'r4',
    name: 'Elena Rostova',
    location: 'Prague, Czechia',
    rating: 5,
    heading: 'Built for visual route planners',
    feedback:
      'Rotating the 3D globe to lock my departure and destination then watching the itinerary assemble feels tactile and fast.',
    verified: true,
    tripTag: 'Zurich & Zermatt · 6 days',
  },
  {
    id: 'r5',
    name: 'Vikram Nair',
    location: 'Kochi, India',
    rating: 5,
    heading: 'Seamless stay previews & weather shifts',
    feedback:
      'Being able to preview Booking.com, Trivago, and Kayak rates with pre-filled dates alongside rain warnings made family planning easy.',
    verified: true,
    tripTag: 'Singapore Family · 4 days',
  },
  {
    id: 'r6',
    name: 'Sophia Chen',
    location: 'Singapore',
    rating: 5,
    heading: 'Neighborhood discovery actually works',
    feedback:
      'Cafes, regional eateries, shopping streets, and heritage landmarks stay cleanly separated instead of dumping restaurants everywhere.',
    verified: true,
    tripTag: 'Amalfi Coast · 5 days',
  },
  {
    id: 'r7',
    name: 'Daniel Brooks',
    location: 'London, UK',
    rating: 5,
    heading: 'Feels like an editorial magazine',
    feedback:
      'Calm Paper theme by day, crisp Night mode on flights, smooth scrolling, and clear verified data throughout every card.',
    verified: true,
    tripTag: 'Paris → Rome · 6 days',
  },
];

function circularOffset(index, active, total) {
  let diff = index - active;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

export default function AnimatedReviewSlider() {
  const { motionEnabled } = useTheme();
  const sectionRef = useRef(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!motionEnabled || paused || !inView) return undefined;
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % REVIEWS.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [motionEnabled, paused, inView]);

  const step = (delta) => {
    setActive((prev) => (prev + delta + REVIEWS.length) % REVIEWS.length);
  };

  return (
    <section
      ref={sectionRef}
      className="ts-reviews-section ts-svgator-section"
      id="reviews"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="ts-reviews-header">
        <div className="ts-section-head" style={{ marginBottom: 0 }}>
          <h2>Field notes from travellers.</h2>
          <p>
            Interactive sliding stories from first-time visitors, solo explorers, and family
            planners.
          </p>
        </div>
        <div className="ts-review-controls">
          <button
            type="button"
            className="ts-round-ctrl"
            aria-label="Previous review"
            onClick={() => step(-1)}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ts-round-ctrl"
            aria-label="Next review"
            onClick={() => step(1)}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <motion.div
        className="ts-slider-stage"
        role="region"
        aria-label="Traveller reviews showcase"
        drag={motionEnabled ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.15}
        onDragEnd={(_e, info) => {
          if (info.offset.x < -50) step(1);
          else if (info.offset.x > 50) step(-1);
        }}
      >
        {REVIEWS.map((item, idx) => {
          const offset = circularOffset(idx, active, REVIEWS.length);
          const abs = Math.abs(offset);
          if (abs > 2) return null;

          const isCenter = offset === 0;
          const xPercent = offset * 56;
          const scale = isCenter ? 1 : abs === 1 ? 0.87 : 0.74;
          const rotateY = offset * -14;
          const opacity = isCenter ? 1 : abs === 1 ? 0.76 : 0.36;
          const zIndex = 10 - abs;

          return (
            <motion.article
              key={item.id}
              className={`ts-slider-review-card${isCenter ? ' is-active' : ''}`}
              style={{ zIndex }}
              initial={false}
              animate={{
                x: `${xPercent}%`,
                scale,
                rotateY: motionEnabled ? rotateY : 0,
                opacity,
                y: abs * 10,
              }}
              transition={{
                type: 'spring',
                stiffness: 220,
                damping: 26,
                mass: 0.9,
              }}
              onClick={() => setActive(idx)}
            >
              <div className="ts-slider-review-top">
                <div className="ts-avatar">
                  {item.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </div>
                <div className="ts-slider-person">
                  <b>{item.name}</b>
                  <small>{item.location}</small>
                </div>
                {item.verified && (
                  <span className="ts-verified-badge">
                    <BadgeCheck size={13} aria-hidden="true" /> Verified
                  </span>
                )}
              </div>

              <div className="ts-slider-stars" aria-label={`${item.rating} out of 5 stars`}>
                {Array.from({ length: item.rating }).map((_, s) => (
                  <Star key={s} size={14} fill="currentColor" aria-hidden="true" />
                ))}
                <span className="ts-trip-chip">{item.tripTag}</span>
              </div>

              <h3 className="ts-slider-heading">
                <Quote size={16} aria-hidden="true" /> {item.heading}
              </h3>
              <p className="ts-slider-quote">“{item.feedback}”</p>
            </motion.article>
          );
        })}
      </motion.div>

      <div className="ts-review-dots" aria-label="Review pagination">
        {REVIEWS.map((r, i) => (
          <button
            type="button"
            key={r.id}
            aria-label={`View review ${i + 1} by ${r.name}`}
            aria-current={i === active ? 'true' : undefined}
            className={i === active ? 'active' : ''}
            onClick={() => setActive(i)}
          />
        ))}
      </div>
    </section>
  );
}
