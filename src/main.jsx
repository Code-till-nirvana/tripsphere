import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './App.css';
import './styles/rebuild.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Hero from './components/custom/Hero.jsx';
import CreateTrip from './create-trip/index.jsx';
import AppLayout from './components/custom/AppLayout.jsx';
import { Toaster } from './components/ui/sonner.jsx';
import Viewtrip from './view-trip/[tripId]/index.jsx';
import MyTrips from './my-trips/index.jsx';
import Admin from './admin/index.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { LenisProvider } from './context/LenisContext.jsx';

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Hero /> },
      { path: 'create-trip', element: <CreateTrip /> },
      { path: 'view-trip/:tripId', element: <Viewtrip /> },
      { path: 'my-trips', element: <MyTrips /> },
      { path: 'admin', element: <Admin /> },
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
  </React.StrictMode>
);
