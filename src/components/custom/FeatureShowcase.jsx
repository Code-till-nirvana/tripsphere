import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  BusFront,
  CalendarDays,
  CloudSun,
  Compass,
  Map,
  PlaneTakeoff,
  ShieldCheck,
  Star,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const reviews = [
  [
    'Aarav Mehta',
    'Weekend traveller',
    'TripSphere helped me turn a vague idea into a realistic day-by-day plan without opening ten different tabs.',
    '4.9',
  ],
  [
    'Maya Sharma',
    'Solo explorer',
    'The destination-specific recommendations make the itinerary feel personal rather than a generic checklist.',
    '5.0',
  ],
  [
    'Rohan Kapoor',
    'Frequent traveller',
    'Having routes, weather, local discovery, and transport comparison together feels like a real travel studio.',
    '4.8',
  ],
];

export default function FeatureShowcase() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.ts-bento-card', {
        y: 30,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.ts-bento-grid',
          start: 'top 84%',
          once: true,
        },
      });

      gsap.from('.ts-review-card', {
        y: 26,
        opacity: 0,
        duration: 0.7,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.ts-reviews-grid',
          start: 'top 86%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={sectionRef}>
      <section className="ts-bento-section" id="features">
        <div className="ts-section-head">
          <h2>A travel workspace structured for real journeys.</h2>
          <p>
            From long-haul air corridors to neighborhood cafes and afternoon route ordering, every
            planning decision sits inside one coherent atlas.
          </p>
        </div>

        <div className="ts-bento-grid">
          <article className="ts-bento-card ts-bento-wide ts-bento-feature">
            <div className="ts-bento-content">
              <div className="ts-bento-icon">
                <PlaneTakeoff size={20} strokeWidth={1.7} />
              </div>
              <h3>Multi-modal domestic &amp; international transport</h3>
              <p>
                Compare flights, trains, buses, and road drives side by side. International trips
                surface air corridors plus destination transit, while domestic routes surface full
                flight schedules, railway inventory, and highway tolls.
              </p>
              <Link to="/create-trip" className="ts-inline-link" data-cursor="Plan">
                Compare transport <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="ts-bento-preview" aria-hidden="true">
              <div className="ts-mini-ticket">
                <small>FLIGHT CORRIDOR · NONSTOP</small>
                <b>DEL → BJS · 06h 15m</b>
                <span>Direct seat &amp; terminal lookup</span>
              </div>
              <div className="ts-mini-ticket muted">
                <small>LOCAL TRANSIT READY</small>
                <b>Rail · Cab · Day Route</b>
                <span>Linked directly to your itinerary</span>
              </div>
            </div>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon">
              <Map size={20} strokeWidth={1.7} />
            </div>
            <h3>Curated non-repeating route view</h3>
            <p>
              Morning, afternoon, and evening stops are deduplicated automatically and ordered for
              short travel hops across the city.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon">
              <Compass size={20} strokeWidth={1.7} />
            </div>
            <h3>Strict neighborhood separation</h3>
            <p>
              Attractions, restaurants, cafes, and parks stay cleanly separated so dinner spots
              never collide with monuments.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon">
              <CalendarDays size={20} strokeWidth={1.7} />
            </div>
            <h3>Live destination events</h3>
            <p>
              Browse concerts, cultural showcases, and seasonal markets matched to your exact arrival
              dates.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon">
              <CloudSun size={20} strokeWidth={1.7} />
            </div>
            <h3>Weather-aware pacing</h3>
            <p>
              Daily temperature and rain risk readouts sit beside your itinerary so outdoor stops
              shift before bad weather hits.
            </p>
          </article>

          <article className="ts-bento-card ts-bento-wide">
            <div className="ts-bento-content">
              <div className="ts-bento-icon">
                <ShieldCheck size={20} strokeWidth={1.7} />
              </div>
              <h3>Offline PDF, expense split &amp; live GPS tracking</h3>
              <p>
                Download a structured offline copy, track group expenses per traveller, and follow
                real route legs on Leaflet maps inside your trip view.
              </p>
            </div>
            <div className="ts-bento-pills" aria-hidden="true">
              <span>
                <BusFront size={14} /> Route Compare
              </span>
              <span>
                <Compass size={14} /> Letter-Flight Nav
              </span>
              <span>
                <ShieldCheck size={14} /> Offline Copy
              </span>
            </div>
          </article>
        </div>

        <div className="ts-comparison-block">
          <div className="ts-section-head">
            <h2>One studio instead of ten open browser tabs.</h2>
          </div>

          <div className="comparison-wrap ts-comparison-wrap">
            <div className="comparison-row comparison-head">
              <span>Capability</span>
              <span>Basic travel app</span>
              <span>Generic portal</span>
              <span>TripSphere</span>
            </div>
            {[
              ['Interactive 3D route globe', '—', '—', '✓'],
              ['Day-by-day non-repeating itinerary', 'Limited', '✓', '✓'],
              ['Category-separated neighborhood explore', '—', 'Partial', '✓'],
              ['Weather-aware daily pacing', '—', '✓', '✓'],
              ['Flights, train, bus & car compare', '✓', '✓', '✓'],
              ['Offline PDF & group expense tracker', '—', 'Partial', '✓'],
            ].map((row) => (
              <div className="comparison-row" key={row[0]}>
                {row.map((cell, idx) => (
                  <span key={idx} className={idx === 3 ? 'check-cell' : ''}>
                    {cell}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ts-reviews-section" id="reviews">
        <div className="ts-section-head">
          <h2>Field notes from travellers.</h2>
          <p>Sample perspectives shaped around TripSphere’s planning workflow.</p>
        </div>

        <div className="ts-reviews-grid">
          {reviews.map(([name, role, text, rating]) => (
            <article className="ts-review-card" key={name}>
              <div className="ts-review-top">
                <div className="ts-avatar">
                  {name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </div>
                <div>
                  <b>{name}</b>
                  <small>{role}</small>
                </div>
                <span className="ts-review-score tabular-nums">
                  <Star size={13} fill="currentColor" /> {rating}
                </span>
              </div>
              <p>“{text}”</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
