/* eslint-disable react/prop-types */
import '@/styles/home-below-fold.css';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock, Compass } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import SkeletonImage from '@/components/custom/SkeletonImage';

const CURATED_ROUTES = [
  {
    city: 'Kyoto',
    country: 'Japan',
    label: 'Kyoto, Japan',
    lat: 35.0116,
    lng: 135.7681,
    subtitle: 'Shrines, Arashiyama groves & Nishiki alley stalls',
    duration: '5–7 days',
    highlight: 'Culture & Rail',
    image:
      'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Zermatt',
    country: 'Switzerland',
    label: 'Zermatt, Switzerland',
    lat: 46.0207,
    lng: 7.7491,
    subtitle: 'Alpine ridges, Glacier Express & lakeside timber walks',
    duration: '4–6 days',
    highlight: 'Scenic Rail',
    image:
      'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Jaipur',
    country: 'India',
    label: 'Jaipur, Rajasthan, India',
    lat: 26.9124,
    lng: 75.7873,
    subtitle: 'Amber fortress walls, stepwells & spice bazaars',
    duration: '3–5 days',
    highlight: 'Heritage & Food',
    image:
      'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Amalfi',
    country: 'Italy',
    label: 'Amalfi, Campania, Italy',
    lat: 40.634,
    lng: 14.6027,
    subtitle: 'Cliffside terraces, coastal ferries & lemon groves',
    duration: '5–6 days',
    highlight: 'Coast & Ferry',
    image:
      'https://images.unsplash.com/photo-1533104816931-20fa691ff6ca?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Paris',
    country: 'France',
    label: 'Paris, Île-de-France, France',
    lat: 48.8566,
    lng: 2.3522,
    subtitle: 'Seine bookstalls, Marais boulangeries & art museums',
    duration: '4–6 days',
    highlight: 'Art & Cafes',
    image:
      'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Dubai',
    country: 'United Arab Emirates',
    label: 'Dubai, United Arab Emirates',
    lat: 25.2048,
    lng: 55.2708,
    subtitle: 'Creek souks, modernist skyline & desert stargazing',
    duration: '4–5 days',
    highlight: 'Architecture & Desert',
    image:
      'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Ubud',
    country: 'Indonesia',
    label: 'Ubud, Bali, Indonesia',
    lat: -8.5069,
    lng: 115.2625,
    subtitle: 'Emerald rice terraces, water temples & coastal cliffs',
    duration: '5–7 days',
    highlight: 'Nature & Wellness',
    image:
      'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Reykjavik',
    country: 'Iceland',
    label: 'Reykjavik, Iceland',
    lat: 64.1466,
    lng: -21.9426,
    subtitle: 'Geothermal lagoons, black-sand coastlines & waterfalls',
    duration: '5–8 days',
    highlight: 'Glaciers & Road',
    image:
      'https://images.unsplash.com/photo-1504829857797-ddff29c27927?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Leh',
    country: 'India',
    label: 'Leh, Ladakh, India',
    lat: 34.1526,
    lng: 77.5771,
    subtitle: 'High mountain passes, monasteries & turquoise alpine lakes',
    duration: '6–8 days',
    highlight: 'Himalayan Passes',
    image:
      'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
  {
    city: 'Banff',
    country: 'Canada',
    label: 'Banff, Alberta, Canada',
    lat: 51.1784,
    lng: -115.5708,
    subtitle: 'Glacial lakes, pine trails & Rocky Mountain rail corridors',
    duration: '5–7 days',
    highlight: 'Peaks & Trails',
    image:
      'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?auto=format&fit=crop&fm=webp&w=640&q=75',
  },
];

function circularOffset(index, active, total) {
  let diff = index - active;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

export default function AnimatedDestinationSlider({ onSelect }) {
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
      setActive((prev) => (prev + 1) % CURATED_ROUTES.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [motionEnabled, paused, inView]);

  const step = (delta) => {
    setActive((prev) => (prev + delta + CURATED_ROUTES.length) % CURATED_ROUTES.length);
  };

  return (
    <section
      ref={sectionRef}
      className="ts-destinations-section"
      id="destinations"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="ts-reviews-header">
        <div className="ts-section-head" style={{ marginBottom: 0 }}>
          <h2>Curated routes ready to customize.</h2>
          <p>
            Slide through 10 international and domestic itineraries or click the active card to
            launch the trip planner pre-filled.
          </p>
        </div>
        <div className="ts-review-controls">
          <button
            type="button"
            className="ts-round-ctrl"
            aria-label="Previous route"
            onClick={() => step(-1)}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ts-round-ctrl"
            aria-label="Next route"
            onClick={() => step(1)}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <motion.div
        className="ts-slider-stage ts-dest-slider-stage"
        role="region"
        aria-label="Curated destinations carousel"
        drag={motionEnabled ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.15}
        onDragEnd={(_e, info) => {
          if (info.offset.x < -50) step(1);
          else if (info.offset.x > 50) step(-1);
        }}
      >
        {CURATED_ROUTES.map((item, idx) => {
          const offset = circularOffset(idx, active, CURATED_ROUTES.length);
          const abs = Math.abs(offset);
          if (abs > 2) return null;

          const isCenter = offset === 0;
          const xPercent = offset * 54;
          const scale = isCenter ? 1 : abs === 1 ? 0.86 : 0.72;
          const rotateY = offset * -15;
          const opacity = isCenter ? 1 : abs === 1 ? 0.78 : 0.36;
          const zIndex = 10 - abs;

          return (
            <motion.article
              key={item.city}
              className={`ts-slider-dest-card${isCenter ? ' is-active' : ''}`}
              style={{ zIndex }}
              initial={false}
              animate={{
                x: `${xPercent}%`,
                scale,
                rotateY: motionEnabled ? rotateY : 0,
                opacity,
                y: abs * 12,
              }}
              transition={{
                type: 'spring',
                stiffness: 215,
                damping: 25,
                mass: 0.9,
              }}
              onClick={() => {
                if (isCenter) {
                  onSelect?.(item);
                } else {
                  setActive(idx);
                }
              }}
              data-cursor={isCenter ? 'Plan Route' : 'Preview'}
            >
              <div className="ts-tilt-media">
                <SkeletonImage
                  src={item.image}
                  srcSet={`${item.image.replace('w=640', 'w=380')} 380w, ${item.image} 640w`}
                  sizes="(max-width: 680px) 340px, 460px"
                  width={640}
                  height={400}
                  alt={`${item.city}, ${item.country}`}
                  loading="lazy"
                  decoding="async"
                />
                <div className="ts-tilt-scrim" />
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
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isCenter) onSelect?.(item);
                          else setActive(idx);
                        }}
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
            </motion.article>
          );
        })}
      </motion.div>

      <div className="ts-review-dots" aria-label="Curated route pagination">
        {CURATED_ROUTES.map((r, i) => (
          <button
            type="button"
            key={r.city}
            aria-label={`View ${r.city}, ${r.country}`}
            aria-current={i === active ? 'true' : undefined}
            className={i === active ? 'active' : ''}
            onClick={() => setActive(i)}
          />
        ))}
      </div>
    </section>
  );
}
