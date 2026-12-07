import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, CalendarDays, Compass, Globe2, MapPin } from 'lucide-react';
import InteractiveGlobe from './InteractiveGlobe';
import DestinationTiltCard from '@/components/motion/DestinationTiltCard';
import KineticWordWipe from '@/components/motion/KineticWordWipe';
import AmbientPattern from '@/components/motion/AmbientPattern';
import FeatureShowcase from './FeatureShowcase';
import Footer from '@/view-trip/components/Footer';
import { useTheme } from '@/context/ThemeContext';

gsap.registerPlugin(ScrollTrigger);

const FEATURED_DESTINATIONS = [
  {
    city: 'Kyoto',
    country: 'Japan',
    label: 'Kyoto, Japan',
    lat: 35.0116,
    lng: 135.7681,
    subtitle: 'Shrines, bamboo groves & quiet tea houses',
    duration: '5–7 days',
    highlight: 'Culture & Rail',
    image:
      'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=80',
  },
  {
    city: 'Zermatt',
    country: 'Switzerland',
    label: 'Zermatt, Switzerland',
    lat: 46.0207,
    lng: 7.7491,
    subtitle: 'Alpine passes, glacier rail & crisp mountain air',
    duration: '4–6 days',
    highlight: 'Scenic Rail',
    image:
      'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1000&q=80',
  },
  {
    city: 'Jaipur',
    country: 'India',
    label: 'Jaipur, Rajasthan, India',
    lat: 26.9124,
    lng: 75.7873,
    subtitle: 'Amber fortresses, stepwells & courtyard dining',
    duration: '3–5 days',
    highlight: 'Heritage & Food',
    image:
      'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1000&q=80',
  },
  {
    city: 'Amalfi',
    country: 'Italy',
    label: 'Amalfi, Campania, Italy',
    lat: 40.634,
    lng: 14.6027,
    subtitle: 'Cliffside terraces, coastal ferries & lemon groves',
    duration: '5–6 days',
    highlight: 'Coast & Drive',
    image:
      'https://images.unsplash.com/photo-1533104816931-20fa691ff6ca?auto=format&fit=crop&w=1000&q=80',
  },
];

export default function Hero() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const { motionEnabled } = useTheme();

  useEffect(() => {
    const prefersReduced =
      !motionEnabled || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.ts-hero-reveal', {
        y: 26,
        opacity: 0,
        duration: 0.9,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.ts-tilt-card', {
        y: 34,
        opacity: 0,
        duration: 0.75,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.ts-destinations-section',
          start: 'top 82%',
          once: true,
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, [motionEnabled]);

  const handlePlanFromGlobe = ({ origin, destination }) => {
    navigate('/create-trip', {
      state: { prefillOrigin: origin, prefillDestination: destination },
    });
  };

  const handleSelectCard = (item) => {
    navigate('/create-trip', {
      state: {
        prefillOrigin: {
          label: 'New Delhi, Delhi, India',
          city: 'New Delhi',
          country: 'India',
          location: { lat: 28.6139, lng: 77.209 },
          source: 'card',
        },
        prefillDestination: {
          label: item.label,
          city: item.city,
          country: item.country,
          location: { lat: item.lat, lng: item.lng },
          source: 'card',
        },
      },
    });
  };

  return (
    <div ref={rootRef} className="home-shell ts-home-shell">
      <section className="ts-hero" id="hero">
        <AmbientPattern variant="hero" />
        <div className="ts-hero-ambient" aria-hidden="true" />
        <div className="ts-hero-grid">
          <div className="ts-hero-copy">
            <h1 className="ts-hero-reveal">
              Travel planned with <KineticWordWipe /> and spatial rhythm.
            </h1>
            <p className="ts-hero-reveal">
              Pick two countries on the interactive 3D globe, inspect realistic air or overland
              corridors, and generate a day-by-day itinerary with weather, real hotel options,
              events, and an editorial destination travel guide.
            </p>
            <div className="ts-hero-actions ts-hero-reveal">
              <button
                type="button"
                className="ts-btn-primary"
                onClick={() => navigate('/create-trip')}
                data-cursor="Start"
              >
                Start planning <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ts-btn-ghost"
                onClick={() => navigate('/my-trips')}
                data-cursor="Saved"
              >
                Open my trips
              </button>
            </div>
            <div className="ts-hero-ledger ts-hero-reveal">
              <span>
                <Globe2 size={15} aria-hidden="true" /> User-driven 3D corridor globe
              </span>
              <span>
                <CalendarDays size={15} aria-hidden="true" /> Day-by-day routes
              </span>
              <span>
                <MapPin size={15} aria-hidden="true" /> Geographic transport logic
              </span>
              <span>
                <Compass size={15} aria-hidden="true" /> Editorial travel guide
              </span>
            </div>
          </div>

          <div className="ts-hero-globe-col ts-hero-reveal">
            <InteractiveGlobe onPlanRoute={handlePlanFromGlobe} />
          </div>
        </div>
      </section>

      <section className="ts-destinations-section" id="destinations">
        <div className="ts-section-head">
          <h2>Curated routes ready to customize.</h2>
          <p>
            Hover to inspect depth or select any destination card to open the trip builder with
            coordinates and regional defaults pre-filled.
          </p>
        </div>

        <div className="ts-destinations-grid">
          {FEATURED_DESTINATIONS.map((item) => (
            <DestinationTiltCard key={item.city} item={item} onSelect={handleSelectCard} />
          ))}
        </div>
      </section>

      <FeatureShowcase />

      <div id="get-started">
        <Footer />
      </div>
    </div>
  );
}
