import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  BusFront,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  Map,
  PlaneTakeoff,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

gsap.registerPlugin(ScrollTrigger);

const REVIEWS = [
  {
    name: 'Aarav Mehta',
    role: 'Weekend traveller · Mumbai',
    text: 'TripSphere turned an entire week across Rajasthan into non-repeating morning, afternoon, and evening stops in one pass.',
    rating: '4.9',
  },
  {
    name: 'Maya Sharma',
    role: 'Solo explorer · Bengaluru',
    text: 'I asked about Tokyo rail etiquette and local markets inside the destination guide without switching tabs once.',
    rating: '5.0',
  },
  {
    name: 'Rohan Kapoor',
    role: 'Frequent flyer · Delhi',
    text: 'Knowing immediately when a route is flight-only versus feasible by train or highway saves so much planning guesswork.',
    rating: '4.8',
  },
  {
    name: 'Elena Rostova',
    role: 'Architectural photographer · Prague',
    text: 'The 3D corridor globe and day-by-day route map made organizing golden-hour stops in Kyoto effortless.',
    rating: '5.0',
  },
  {
    name: 'Vikram Nair',
    role: 'Family planner · Kochi',
    text: 'Having Trivago, Booking.com, and Kayak previews right beside the weather warnings kept all five days realistic.',
    rating: '4.9',
  },
  {
    name: 'Sophia Chen',
    role: 'Food & culture traveller · Singapore',
    text: 'The separation between cafes, regional cuisine, and neighborhood landmarks means dinner recommendations never overlap monuments.',
    rating: '5.0',
  },
  {
    name: 'Daniel Brooks',
    role: 'Rail enthusiast · London',
    text: 'Clean interface, calm typography, and real emergency & local-etiquette guidance built right into the itinerary footer.',
    rating: '4.9',
  },
];

const COMPARISON_ROWS = [
  ['Interactive 3D user-controlled route globe', '—', '—', '✓'],
  ['Geography-aware transport feasibility', '—', 'Limited', '✓'],
  ['Day-by-day non-repeating itinerary', 'Limited', '✓', '✓'],
  ['Category-separated neighborhood explore', '—', 'Partial', '✓'],
  ['Hotel previews (Booking, Trivago, Kayak)', '—', '✓', '✓'],
  ['Verified destination guide & AI concierge', '—', '—', '✓'],
];

export default function FeatureShowcase() {
  const sectionRef = useRef(null);
  const { motionEnabled } = useTheme();
  const [activeReview, setActiveReview] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!motionEnabled || paused) return undefined;
    const timer = window.setInterval(() => {
      setActiveReview((prev) => (prev + 1) % REVIEWS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [motionEnabled, paused]);

  useEffect(() => {
    const prefersReduced =
      !motionEnabled || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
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

      gsap.from('.ts-check-pop', {
        scale: 0.4,
        opacity: 0,
        y: 8,
        duration: 0.45,
        stagger: 0.14,
        ease: 'back.out(1.7)',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.ts-comparison-wrap',
          start: 'top 82%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [motionEnabled]);

  const orderedReviews = [
    ...REVIEWS.slice(activeReview),
    ...REVIEWS.slice(0, activeReview),
  ];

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
              <div className="ts-bento-icon" aria-hidden="true">
                <PlaneTakeoff size={20} strokeWidth={1.7} />
              </div>
              <h3>Geography-aware domestic &amp; international transport</h3>
              <p>
                Automatically separates realistic road/rail corridors from long-haul flights — never
                suggesting impossible buses or cars across oceans, while surfacing complete schedules
                when trains or drives make sense.
              </p>
              <Link to="/create-trip" className="ts-inline-link" data-cursor="Plan">
                Compare transport <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="ts-bento-preview" aria-hidden="true">
              <div className="ts-mini-ticket">
                <small>INTERCONTINENTAL · AIR ONLY</small>
                <b>Indore → Tokyo</b>
                <span>Flight schedules + local Tokyo transit</span>
              </div>
              <div className="ts-mini-ticket muted">
                <small>REGIONAL · MULTI-MODAL</small>
                <b>Flights · Express Rail · Bus · Drive</b>
                <span>Complete fare &amp; duration comparison</span>
              </div>
            </div>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon" aria-hidden="true">
              <Map size={20} strokeWidth={1.7} />
            </div>
            <h3>Curated non-repeating route view</h3>
            <p>
              Morning, afternoon, and evening stops are deduplicated automatically and ordered for
              short travel hops across the city.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon" aria-hidden="true">
              <Compass size={20} strokeWidth={1.7} />
            </div>
            <h3>Strict neighborhood separation</h3>
            <p>
              Attractions, restaurants, cafes, and parks stay cleanly separated so dinner spots
              never collide with monuments.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon" aria-hidden="true">
              <CalendarDays size={20} strokeWidth={1.7} />
            </div>
            <h3>Live destination events</h3>
            <p>
              Browse concerts, cultural showcases, and official holidays matched to your exact trip
              dates.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon" aria-hidden="true">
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
              <div className="ts-bento-icon" aria-hidden="true">
                <ShieldCheck size={20} strokeWidth={1.7} />
              </div>
              <h3>Trivago, Booking &amp; Kayak + Magazine Travel Guide</h3>
              <p>
                Preview stays inside TripSphere before booking with providers, and explore an
                editorial destination guide with etiquette, emergency contacts, and an AI assistant.
              </p>
            </div>
            <div className="ts-bento-pills" aria-hidden="true">
              <span>
                <BusFront size={14} /> Smart Feasibility
              </span>
              <span>
                <Compass size={14} /> Letter-Flight Nav
              </span>
              <span>
                <ShieldCheck size={14} /> Editorial Guide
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
              <span>Basic app</span>
              <span>Generic portal</span>
              <span>TripSphere</span>
            </div>
            {COMPARISON_ROWS.map((row) => (
              <div className="comparison-row ts-comparison-row-animated" key={row[0]}>
                <span>{row[0]}</span>
                <span>{row[1]}</span>
                <span>{row[2]}</span>
                <span className="check-cell ts-tick-cell">
                  <div className="ts-check-pop" aria-label="Included">
                    <Check size={15} strokeWidth={2.75} aria-hidden="true" />
                  </div>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        className="ts-reviews-section"
        id="reviews"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="ts-reviews-header">
          <div className="ts-section-head" style={{ marginBottom: 0 }}>
            <h2>Field notes from travellers.</h2>
            <p>Sample perspectives shaped around TripSphere’s planning workflow.</p>
          </div>
          <div className="ts-review-controls">
            <button
              type="button"
              className="ts-round-ctrl"
              aria-label="Previous review"
              onClick={() =>
                setActiveReview((prev) => (prev - 1 + REVIEWS.length) % REVIEWS.length)
              }
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ts-round-ctrl"
              aria-label="Next review"
              onClick={() => setActiveReview((prev) => (prev + 1) % REVIEWS.length)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ts-reviews-carousel" role="region" aria-label="Traveller reviews carousel">
          {orderedReviews.slice(0, 4).map((item, idx) => (
            <article
              className={`ts-review-card${idx === 0 ? ' is-featured' : ''}`}
              key={`${item.name}-${activeReview}`}
            >
              <div className="ts-review-top">
                <div className="ts-avatar">
                  {item.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </div>
                <div>
                  <b>{item.name}</b>
                  <small>{item.role}</small>
                </div>
                <span className="ts-review-score tabular-nums">
                  <Star size={13} fill="currentColor" aria-hidden="true" /> {item.rating}
                </span>
              </div>
              <p>“{item.text}”</p>
            </article>
          ))}
        </div>

        <div className="ts-review-dots" aria-hidden="true">
          {REVIEWS.map((r, i) => (
            <button
              type="button"
              key={r.name}
              tabIndex={-1}
              className={i === activeReview ? 'active' : ''}
              onClick={() => setActiveReview(i)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
