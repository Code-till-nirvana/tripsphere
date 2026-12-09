/* eslint-disable react-refresh/only-export-components */
import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './App.css';
import './styles/rebuild.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import AppLayout from './components/custom/AppLayout.jsx';
import { Toaster } from './components/ui/sonner.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { LenisProvider } from './context/LenisContext.jsx';

const Hero = lazy(() => import('./components/custom/Hero.jsx'));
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
      { index: true, element: withSuspense(<Hero />) },
      { path: 'create-trip', element: withSuspense(<CreateTrip />) },
      { path: 'view-trip/:tripId', element: withSuspense(<Viewtrip />) },
      { path: 'my-trips', element: withSuspense(<MyTrips />) },
      { path: 'admin', element: withSuspense(<Admin />) },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <LenisProvider>
        <Toaster />
        <RouterProvider router={router} />
      </LenisProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
