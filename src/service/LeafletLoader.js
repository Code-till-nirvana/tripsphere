let pendingLoad = null;

export function loadLeaflet() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.L) return Promise.resolve(window.L);
  if (pendingLoad) return pendingLoad;

  pendingLoad = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-tripsphere-leaflet]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
      link.crossOrigin = 'anonymous';
      link.dataset.tripsphereLeaflet = 'true';
      document.head.appendChild(link);
    }

    const oldScript = document.querySelector('script[data-tripsphere-leaflet]');
    if (oldScript) oldScript.remove();

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
    script.crossOrigin = 'anonymous';
    script.async = true;
    script.dataset.tripsphereLeaflet = 'true';
    script.onload = () => resolve(window.L);
    script.onerror = (err) => {
      script.remove();
      pendingLoad = null;
      reject(err);
    };
    document.head.appendChild(script);
  });

  return pendingLoad;
}
