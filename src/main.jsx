/* eslint-disable react-refresh/only-export-components */
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './App.css';
import './styles/rebuild.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import AppLayout from './components/custom/AppLayout.jsx';
import Hero from './components/custom/Hero.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { LenisProvider } from './context/LenisContext.jsx';

const LazyToaster = lazy(() =>
  import('./components/ui/sonner.jsx').then((m) => ({ default: m.Toaster }))
);

const CreateTrip = lazy(() => import('./create-trip/index.jsx'));
const Viewtrip = lazy(() => import('./view-trip/[tripId]/index.jsx'));
const MyTrips = lazy(() => import('./my-trips/index.jsx'));
const Admin = lazy(() => import('./admin/index.jsx'));

function RouteSkeleton() {
  return (
    <div className="ts-route-skeleton" role="status" aria-live="polite">
      <div className="ts-route-skeleton-bar" />
    </div>
  );
}

const withSuspense = (node) => <Suspense fallback={<RouteSkeleton />}>{node}</Suspense>;

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Hero /> },
      { path: 'create-trip', element: withSuspense(<CreateTrip />) },
      { path: 'view-trip/:tripId', element: withSuspense(<Viewtrip />) },
      { path: 'my-trips', element: withSuspense(<MyTrips />) },
      { path: 'admin', element: withSuspense(<Admin />) },
    ],
  },
]);

function DeferredToaster() {
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const events = ['pointerdown', 'keydown', 'touchstart'];
    let timer = null;
    const cleanup = () => {
      events.forEach((ev) => window.removeEventListener(ev, enable));
      if (timer !== null) window.clearTimeout(timer);
    };
    const enable = () => {
      if (cancelled) return;
      cleanup();
      setReady(true);
    };
    events.forEach((ev) => window.addEventListener(ev, enable, { passive: true, once: true }));
    timer = window.setTimeout(enable, 2800);
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return ready ? (
    <Suspense fallback={null}>
      <LazyToaster />
    </Suspense>
  ) : null;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <LenisProvider>
        <DeferredToaster />
        <RouterProvider router={router} />
      </LenisProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
