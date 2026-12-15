import '@/styles/home-below-fold.css';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  BusFront,
  CalendarDays,
  Check,
  CloudSun,
  Compass,
  Map,
  PlaneTakeoff,
  ShieldCheck,
} from 'lucide-react';
import AnimatedReviewSlider from '@/components/motion/AnimatedReviewSlider';
import { useTheme } from '@/context/ThemeContext';

gsap.registerPlugin(ScrollTrigger);

const COMPARISON_ROWS = [
  ['Interactive 3D user-controlled route globe', '—', '—', '✓'],
  ['Geography-aware transport feasibility', '—', 'Limited', '✓'],
  ['Day-by-day non-repeating diverse itinerary', 'Limited', '✓', '✓'],
  ['Category-separated neighborhood explore', '—', 'Partial', '✓'],
  ['Hotel previews (Booking, Trivago, Kayak)', '—', '✓', '✓'],
  ['First-time visitor Travel Guide & AI concierge', '—', '—', '✓'],
];

export default function FeatureShowcase() {
  const sectionRef = useRef(null);
  const { motionEnabled } = useTheme();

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
        scale: 0.35,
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
            <h3>Diverse balanced daily pacing</h3>
            <p>
              Morning, afternoon, and evening stops rotate across landmarks, nature, food districts,
              and markets so no day ever repeats museums back to back.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon" aria-hidden="true">
              <Compass size={20} strokeWidth={1.7} />
            </div>
            <h3>Strict neighborhood separation</h3>
            <p>
              Attractions, restaurants, cafes, and parks stay cleanly separated and distinct from
              your daily itinerary cards.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon" aria-hidden="true">
              <CalendarDays size={20} strokeWidth={1.7} />
            </div>
            <h3>Live destination events</h3>
            <p>
              Browse concerts, cultural showcases, and official public holidays matched to your exact
              trip window.
            </p>
          </article>

          <article className="ts-bento-card">
            <div className="ts-bento-icon" aria-hidden="true">
              <CloudSun size={20} strokeWidth={1.7} />
            </div>
            <h3>Weather-aware packing &amp; shifts</h3>
            <p>
              Daily temperature and rain risk readouts adjust outdoor stops and generate weather
              packing checklists automatically.
            </p>
          </article>

          <article className="ts-bento-card ts-bento-wide">
            <div className="ts-bento-content">
              <div className="ts-bento-icon" aria-hidden="true">
                <ShieldCheck size={20} strokeWidth={1.7} />
              </div>
              <h3>Trivago, Booking &amp; Kayak + First-Timer Travel Guide</h3>
              <p>
                Preview stays inside TripSphere before booking with providers, and explore an
                editorial destination guide with arrival essentials, emergency contacts, and AI Q&amp;A.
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

      <AnimatedReviewSlider />
    </div>
  );
}
