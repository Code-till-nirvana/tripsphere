import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ArrowRight, CalendarDays, Compass, Globe2, MapPin } from 'lucide-react';
import InteractiveGlobe from './InteractiveGlobe';
import HeroThreeScene from '@/components/motion/HeroThreeScene';
import AnimatedDestinationSlider from '@/components/motion/AnimatedDestinationSlider';
import KineticWordWipe from '@/components/motion/KineticWordWipe';
import AmbientPattern from '@/components/motion/AmbientPattern';
import FeatureShowcase from './FeatureShowcase';
import Footer from '@/view-trip/components/Footer';
import { useTheme } from '@/context/ThemeContext';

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
      <AmbientPattern variant="hero" />
      <section className="ts-hero" id="hero">
        <HeroThreeScene />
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

      <AnimatedDestinationSlider onSelect={handleSelectCard} />

      <FeatureShowcase />

      <div id="get-started">
        <Footer />
      </div>
    </div>
  );
}
