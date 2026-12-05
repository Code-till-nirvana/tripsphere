import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Compass, Map, Plane, Sparkles } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollReveal } from '@/components/motion/MotionPrimitives';

gsap.registerPlugin(ScrollTrigger);

const CHAPTERS = [
  {
    num: '01',
    title: 'Day-by-Day Plan',
    summary: 'Structured morning, afternoon, and evening stops tailored to your destination and trip length.',
    detail: 'Optimize stop order with one click, regenerate any day without losing your trip, and export stops to your calendar.',
    tags: ['Optimize route', 'Regenerate day', 'Calendar export'],
    Icon: CalendarDays,
  },
  {
    num: '02',
    title: 'Interactive Route View',
    summary: 'Real OpenStreetMap pins and OSRM driving paths connecting every stop on your day plan.',
    detail: 'Inspect driving distance and estimated travel time between stops, or open the full multi-stop route in Google Maps.',
    tags: ['Leaflet map', 'OSRM driving route', 'Numbered pins'],
    Icon: Map,
  },
  {
    num: '03',
    title: 'Smart Travel Comparison',
    summary: 'Compare Private Car (live fuel + NHAI tolls), AbhiBus, Trains, and Flights side by side.',
    detail: 'Mix outbound and return modes freely, rank Cheapest, Fastest, Best Value, and Most Convenient, and book directly on partner sites.',
    tags: ['Live fuel & tolls', 'AbhiBus & Trains', 'Google Flights'],
    Icon: Plane,
  },
  {
    num: '04',
    title: 'Weather, Events & Offline PDF',
    summary: '7-day forecast, nearby attractions, cafes, restaurants, parks, and live local events in one workspace.',
    detail: 'Download a clean, print-ready day-by-day PDF itinerary to keep on your phone even when you are offline.',
    tags: ['Weather intelligence', 'Local discovery', 'Offline PDF'],
    Icon: Compass,
  },
];

export default function StickyWorkflow() {
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef(null);
  const cardRefs = useRef([]);
  const reduced = useReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    if (reduced) return undefined;

    const ctx = gsap.context(() => {
      cardRefs.current.forEach((card, idx) => {
        if (!card) return;
        ScrollTrigger.create({
          trigger: card,
          start: 'top 55%',
          end: 'bottom 45%',
          onEnter: () => setActiveIdx(idx),
          onEnterBack: () => setActiveIdx(idx),
        });
      });
    }, containerRef);

    return () => ctx.revert();
  }, [reduced]);

  const active = CHAPTERS[activeIdx] || CHAPTERS[0];
  const progressPct = ((activeIdx + 1) / CHAPTERS.length) * 100;

  return (
    <section className="ts-sticky-section" ref={containerRef} aria-label="How TripSphere works">
      <div className="ts-sticky-left">
        <span className="ts-sticky-kicker"><Sparkles size={13} /> WORKFLOW</span>
        <h2>Every stage of your trip, connected as you scroll.</h2>
        <p>From route discovery to live fares and offline PDFs, TripSphere keeps your entire journey in one calm workspace.</p>
        <div className="ts-sticky-progress">
          <div className="ts-sticky-progress-head">
            <span>Stage {active.num} / 0{CHAPTERS.length}</span>
            <span>{Math.round(progressPct)}%</span>
          </div>
          <div className="ts-sticky-progress-bar">
            <span style={{ width: `${progressPct}%` }} />
          </div>
          <strong>{active.title}</strong>
          <small>{active.detail}</small>
        </div>
      </div>

      <div className="ts-sticky-steps">
        {CHAPTERS.map((chapter, idx) => {
          const Icon = chapter.Icon;
          return (
            <ScrollReveal key={chapter.num} delay={idx * 0.05}>
              <article
                ref={(el) => { cardRefs.current[idx] = el; }}
                className={`ts-sticky-card ${activeIdx === idx ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
              >
                <div className="ts-sticky-card-head">
                  <span className="ts-sticky-step-num">{chapter.num}</span>
                  <span className="ts-sticky-card-icon"><Icon size={19} /></span>
                </div>
                <h3>{chapter.title}</h3>
                <p>{chapter.summary}</p>
                <div className="ts-sticky-tags">
                  {chapter.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </div>
              </article>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}
