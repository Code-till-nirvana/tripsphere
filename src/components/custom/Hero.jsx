import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Compass, Globe2, MapPin } from 'lucide-react';
import KineticWordWipe from '@/components/motion/KineticWordWipe';
import Footer from '@/view-trip/components/Footer';

class HeroPortalBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    // eslint-disable-next-line react/prop-types
    const { children } = this.props;
    return this.state.hasError ? null : children;
  }
}

const HeroDestinationPortal = lazy(() => import('@/components/3d/HeroDestinationPortal'));
const WorldRouteGlobeSection = lazy(() => import('@/components/3d/WorldRouteGlobeSection'));
const AnimatedDestinationSlider = lazy(() => import('@/components/motion/AnimatedDestinationSlider'));
const FeatureShowcase = lazy(() => import('./FeatureShowcase'));

const HERO_PREVIEW_SRC =
  'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&fm=webp&w=420&q=74';

export default function Hero() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const portalMountRef = useRef(null);
  const globeGateRef = useRef(null);
  const sliderGateRef = useRef(null);
  const featureGateRef = useRef(null);
  const [mountPortal, setMountPortal] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [mountGlobe, setMountGlobe] = useState(false);
  const [mountSlider, setMountSlider] = useState(false);
  const [mountFeatures, setMountFeatures] = useState(false);

  // Defer WebGL 3D Hero portal mount after first paint (immediately on first interaction on compact screens)
  useEffect(() => {
    let cancelled = false;
    let done = false;
    let idleId = null;
    let timerId = null;
    const windowEvents = ['scroll', 'keydown'];
    const portalEvents = ['pointerdown', 'touchstart'];
    const portalEl = portalMountRef.current;

    const cleanup = () => {
      windowEvents.forEach((ev) => window.removeEventListener(ev, onInteract));
      if (portalEl) {
        portalEvents.forEach((ev) => portalEl.removeEventListener(ev, onInteract));
      }
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };

    const activate = () => {
      if (done || cancelled) return;
      done = true;
      cleanup();
      setMountPortal(true);
    };

    function onInteract() {
      activate();
    }

    windowEvents.forEach((ev) => window.addEventListener(ev, onInteract, { passive: true, once: true }));
    if (portalEl) {
      portalEvents.forEach((ev) => portalEl.addEventListener(ev, onInteract, { passive: true, once: true }));
    }

    // Mount right after first frame on desktop (avoid delaying portal); keep mobile deferred until idle/interaction
    if (typeof window.requestAnimationFrame === 'function' && !window.matchMedia?.('(max-width: 767px)').matches) {
      idleId = window.requestAnimationFrame(() => activate());
    } else if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(() => {
        if (cancelled || done) return;
        const isCompact = window.matchMedia?.('(max-width: 767px)').matches;
        if (!isCompact) activate();
      }, { timeout: 220 });
    } else {
      timerId = window.setTimeout(() => {
        if (cancelled || done) return;
        const isCompact = window.matchMedia?.('(max-width: 767px)').matches;
        if (!isCompact) activate();
      }, 120);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(idleId);
      }
      cleanup();
    };
  }, []);

  // Gate below-the-fold heavy sections behind IntersectionObserver + hash navigation
  useEffect(() => {
    const syncHashGates = () => {
      const hash = window.location.hash;
      if (hash === '#world-route-globe') setMountGlobe(true);
      if (hash === '#destinations') setMountSlider(true);
      if (hash === '#features' || hash === '#reviews') setMountFeatures(true);
    };
    syncHashGates();
    window.addEventListener('hashchange', syncHashGates);

    if (typeof IntersectionObserver === 'undefined') {
      setMountGlobe(true);
      setMountSlider(true);
      setMountFeatures(true);
      return () => window.removeEventListener('hashchange', syncHashGates);
    }

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting && entry.boundingClientRect.top >= window.innerHeight) return;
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
    return () => {
      window.removeEventListener('hashchange', syncHashGates);
      obs.disconnect();
    };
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
            <div ref={portalMountRef} className="ts-portal-mount">
              <div
                className={`ts-portal-stage ts-portal-floating ts-portal-lcp-preview${portalReady ? ' is-ready' : ''}`}
                aria-hidden={portalReady}
              >
                <img
                  src={HERO_PREVIEW_SRC}
                  alt="India featured destination portal preview"
                  width={420}
                  height={460}
                  crossOrigin="anonymous"
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              {mountPortal && (
                <div className={`ts-portal-canvas-layer${portalReady ? ' is-ready' : ''}`}>
                  <HeroPortalBoundary>
                    <Suspense fallback={null}>
                      <HeroDestinationPortal
                        onSelectDestination={handleSelectCard}
                        onReady={() => setPortalReady(true)}
                      />
                    </Suspense>
                  </HeroPortalBoundary>
                </div>
              )}
            </div>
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
