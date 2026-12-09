import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Compass, Globe2, MapPin } from 'lucide-react';
import KineticWordWipe from '@/components/motion/KineticWordWipe';
import Footer from '@/view-trip/components/Footer';

const HeroDestinationPortal = lazy(() => import('@/components/3d/HeroDestinationPortal'));
const WorldRouteGlobeSection = lazy(() => import('@/components/3d/WorldRouteGlobeSection'));
const AnimatedDestinationSlider = lazy(() => import('@/components/motion/AnimatedDestinationSlider'));
const FeatureShowcase = lazy(() => import('./FeatureShowcase'));

const HERO_PREVIEW_SRC =
  'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&fm=webp&w=420&q=74';

export default function Hero() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const globeGateRef = useRef(null);
  const sliderGateRef = useRef(null);
  const featureGateRef = useRef(null);
  const [mountPortal, setMountPortal] = useState(false);
  const [mountGlobe, setMountGlobe] = useState(false);
  const [mountSlider, setMountSlider] = useState(false);
  const [mountFeatures, setMountFeatures] = useState(false);

  // Defer WebGL 3D Hero portal mount after first paint (immediately on first interaction on compact screens)
  useEffect(() => {
    const isCompact = typeof window !== 'undefined' && window.innerWidth < 768;
    let done = false;
    let timerId = null;

    const activate = () => {
      if (done) return;
      done = true;
      setMountPortal(true);
    };

    if (isCompact) {
      const events = ['pointerdown', 'touchstart', 'scroll', 'keydown'];
      const onInteract = () => {
        events.forEach((ev) => window.removeEventListener(ev, onInteract));
        activate();
      };
      events.forEach((ev) => window.addEventListener(ev, onInteract, { passive: true, once: true }));
      timerId = window.setTimeout(activate, 7500);
      return () => {
        window.clearTimeout(timerId);
        events.forEach((ev) => window.removeEventListener(ev, onInteract));
      };
    }

    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(activate, { timeout: 350 });
      return () => window.cancelIdleCallback(id);
    }
    timerId = window.setTimeout(activate, 80);
    return () => window.clearTimeout(timerId);
  }, []);

  // Gate below-the-fold heavy sections behind IntersectionObserver
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setMountGlobe(true);
      setMountSlider(true);
      setMountFeatures(true);
      return undefined;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target === globeGateRef.current) setMountGlobe(true);
          if (entry.target === sliderGateRef.current) setMountSlider(true);
          if (entry.target === featureGateRef.current) setMountFeatures(true);
          obs.unobserve(entry.target);
        });
      },
      { rootMargin: '260px' },
    );

    if (globeGateRef.current) obs.observe(globeGateRef.current);
    if (sliderGateRef.current) obs.observe(sliderGateRef.current);
    if (featureGateRef.current) obs.observe(featureGateRef.current);
    return () => obs.disconnect();
  }, []);

  const handlePlanFromGlobe = ({ origin, destination }) => {
    navigate('/create-trip', {
      state: { prefillOrigin: origin, prefillDestination: destination },
    });
  };

  const handleSelectCard = (item) => {
    const isOriginIndia =
      /india/i.test(item.country || item.label || '') && /delhi/i.test(item.city || '');
    const defaultOrigin = isOriginIndia
      ? {
          label: 'London, United Kingdom',
          city: 'London',
          country: 'United Kingdom',
          location: { lat: 51.5072, lng: -0.1276 },
          source: 'card',
        }
      : {
          label: 'New Delhi, Delhi, India',
          city: 'New Delhi',
          country: 'India',
          location: { lat: 28.6139, lng: 77.209 },
          source: 'card',
        };
    navigate('/create-trip', {
      state: {
        prefillOrigin: defaultOrigin,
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
              >
                Start planning <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ts-btn-ghost"
                onClick={() => navigate('/my-trips')}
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

          <div className="ts-hero-globe-col">
            {mountPortal ? (
              <Suspense fallback={<div className="ts-portal-stage ts-portal-floating" />}>
                <HeroDestinationPortal onSelectDestination={handleSelectCard} />
              </Suspense>
            ) : (
              <div className="ts-portal-stage ts-portal-floating ts-portal-lcp-preview">
                <img
                  src={HERO_PREVIEW_SRC}
                  alt="India featured destination portal preview"
                  width={420}
                  height={460}
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <div ref={globeGateRef} style={{ minHeight: 540 }}>
        {mountGlobe ? (
          <Suspense fallback={<div style={{ height: 540 }} />}>
            <WorldRouteGlobeSection onPlanRoute={handlePlanFromGlobe} />
          </Suspense>
        ) : (
          <div style={{ height: 540 }} aria-hidden="true" />
        )}
      </div>

      <div ref={sliderGateRef} style={{ minHeight: 420 }}>
        {mountSlider ? (
          <Suspense fallback={<div style={{ minHeight: 420 }} />}>
            <AnimatedDestinationSlider onSelect={handleSelectCard} />
          </Suspense>
        ) : (
          <div style={{ minHeight: 420 }} aria-hidden="true" />
        )}
      </div>

      <div ref={featureGateRef} style={{ minHeight: 480 }}>
        {mountFeatures ? (
          <Suspense fallback={<div style={{ minHeight: 480 }} />}>
            <FeatureShowcase />
          </Suspense>
        ) : (
          <div style={{ minHeight: 480 }} aria-hidden="true" />
        )}
      </div>

      <div id="get-started">
        <Footer />
      </div>
    </div>
  );
}
