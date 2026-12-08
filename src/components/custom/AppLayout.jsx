/* eslint-disable react/prop-types */
import { Component, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header.jsx';
import { useLenis } from '@/context/LenisContextValue';
import CustomCursor from '@/components/motion/CustomCursor.jsx';
import PageIntroLoader from '@/components/motion/PageIntroLoader.jsx';
import AmbientPattern from '@/components/motion/AmbientPattern.jsx';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('TripSphere UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="planner-page" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
          <div className="planner-card" style={{ maxWidth: 480, textAlign: 'center' }}>
            <h1>Something went off route</h1>
            <p>We ran into an unexpected interface error. Reload to restore your workspace.</p>
            <button
              type="button"
              className="ts-btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload TripSphere
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteScrollSync() {
  const { pathname } = useLocation();
  const { lenis } = useLenis();

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, lenis]);

  return null;
}

export default function AppLayout() {
  return (
    <AppErrorBoundary>
      <RouteScrollSync />
      <AmbientPattern variant="global" />
      <PageIntroLoader />
      <CustomCursor />
      <Header />
      <main className="ts-route-stage">
        <Outlet />
      </main>
    </AppErrorBoundary>
  );
}
