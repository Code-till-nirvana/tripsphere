/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { searchLocations } from '@/service/LocationService';

export default function GoogleAddressAutocomplete({
  value,
  onChange,
  onQueryChange,
  inputId,
  placeholder = 'Search a city or destination',
}) {
  const [query, setQuery] = useState(value?.label || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef();
  const controllerRef = useRef(null);

  useEffect(() => setQuery(value?.label || ''), [value?.label]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      controllerRef.current?.abort();
    },
    [],
  );

  const handleChange = (e) => {
    const next = e.target.value;
    setQuery(next);
    setOpen(true);
    onQueryChange?.(next);
    clearTimeout(timer.current);
    controllerRef.current?.abort();

    if (next.trim().length < 2) {
      setResults([]);
      return;
    }

    timer.current = setTimeout(async () => {
      const controller = new AbortController();
      controllerRef.current = controller;
      try {
        const items = await searchLocations(next, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setResults(items);
        }
      } catch {
        /* Aborted by newer keystroke */
      }
    }, 280);
  };

  const choose = (item) => {
    controllerRef.current?.abort();
    setQuery(item.label);
    setOpen(false);
    onChange?.({
      label: item.label,
      city: item.city,
      country: item.country,
      location: { lat: item.latitude, lng: item.longitude },
      source: 'geocoding',
    });
  };

  return (
    <div className="address-picker">
      <div className="address-input">
        <Search size={17} aria-hidden="true" />
        <input
          id={inputId}
          value={query}
          onChange={handleChange}
          onFocus={() => query.length > 1 && setOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
        />
      </div>
      {open && results.length > 0 && (
        <div className="address-results">
          {results.map((item) => (
            <button
              type="button"
              key={`${item.label}-${item.latitude}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(item)}
            >
              <MapPin size={16} aria-hidden="true" />
              <span>
                <b>{item.city}</b>
                <small>{[item.admin1, item.country].filter(Boolean).join(', ') || item.label}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
