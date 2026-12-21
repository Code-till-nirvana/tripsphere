/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { getDestinationImage } from '@/service/ImageService';
import { selectIllustrativeVisual } from '@/service/IllustrativeFallback';
import { useTheme } from '@/context/ThemeContext';
import SkeletonImage from '@/components/custom/SkeletonImage';

const CURATED_DESTINATION_EDITORIAL = [
  [
    /delhi/i,
    {
      photo: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&fm=webp&w=1080&q=78',
      region: 'National Capital Territory of Delhi, India',
      intro:
        'Layered centuries of Mughal citadels, Lutyens avenues, spice bazaars, and living neighborhood culture along the Yamuna.',
    },
  ],
  [
    /jaipur/i,
    {
      photo: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&fm=webp&w=1080&q=78',
      region: 'Rajasthan, India',
      intro:
        'Terracotta palaces, hilltop astronomical observatories, and sandstone bastions framed by the rugged Aravalli ridge.',
    },
  ],
  [
    /tokyo|japan/i,
    {
      photo: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&fm=webp&w=1080&q=78',
      region: 'Kanto Region, Japan',
      intro:
        'Cedar lantern alleyways and Meiji forest shrines meeting glass rail corridors and precision neighborhood craft.',
    },
  ],
  [
    /goa/i,
    {
      photo: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&fm=webp&w=1080&q=78',
      region: 'Konkan Coast, India',
      intro:
        'Palm-lined Arabian Sea coves, whitewashed heritage chapels, laterite forts, and relaxed coastal estuary towns.',
    },
  ],
  [
    /paris|france/i,
    {
      photo: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&fm=webp&w=1080&q=78',
      region: 'Île-de-France, France',
      intro:
        'Limestone boulevards, riverfront bookstalls, iron landmarks, and timeless architectural symmetry along the Seine.',
    },
  ],
  [
    /dubai/i,
    {
      photo: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&fm=webp&w=1080&q=78',
      region: 'United Arab Emirates',
      intro:
        'Wind-tower heritage creeks beside Gulf waterfront promenades and desert dunes stretching inland from the coast.',
    },
  ],
  [
    /russia|moscow/i,
    {
      photo: 'https://images.unsplash.com/photo-1513326738677-b964603b136d?auto=format&fit=crop&fm=webp&w=1080&q=78',
      region: 'Central Federal District, Russia',
      intro:
        'Polychrome onion domes, monumental granite squares, imperial boulevards, and expansive riverfront panoramas.',
    },
  ],
];

function matchEditorialPreset(label = '') {
  const hit = CURATED_DESTINATION_EDITORIAL.find(([rx]) => rx.test(label));
  return hit ? hit[1] : null;
}

function summarizeExtract(text = '') {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  const firstTwo = sentences.slice(0, 2).join(' ');
  return firstTwo.length > 195 ? `${firstTwo.slice(0, 192).trim()}…` : firstTwo;
}

function formatRegionLine(label = '', city = '', preset = null) {
  const parts = String(label || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 1) {
    const rest = parts.slice(1).join(', ');
    if (rest) return rest;
  }
  return preset?.region || (city ? `${city} Region` : 'Destination Atlas');
}

export default function InfoSection({ trip }) {
  const { motionEnabled } = useTheme();
  const sectionRef = useRef(null);
  const mediaRef = useRef(null);

  const selection = trip?.userSelection || {};
  const rawLabel = selection.location?.label || '';
  const destinationLabel = rawLabel || 'Your destination';
  const city =
    selection.location?.city ||
    destinationLabel.split(',')[0]?.trim() ||
    'Destination';

  const preset = matchEditorialPreset(destinationLabel);
  const regionLine = formatRegionLine(destinationLabel, city, preset);
  const fallbackVisual = selectIllustrativeVisual({
    name: city,
    details: regionLine,
    kind: 'attraction',
  });

  const [photo, setPhoto] = useState(() => preset?.photo || '');
  const [photoLoading, setPhotoLoading] = useState(() => !preset?.photo && Boolean(rawLabel));
  const [intro, setIntro] = useState(
    () =>
      preset?.intro ||
      `Curated multi-day architecture, local neighborhoods, and geographic routing across ${city}.`,
  );
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const nextPreset = matchEditorialPreset(destinationLabel);
    setPhoto(nextPreset?.photo || '');
    setPhotoLoading(!nextPreset?.photo && Boolean(rawLabel));
    setIntro(
      nextPreset?.intro ||
        `Curated multi-day architecture, local neighborhoods, and geographic routing across ${city}.`,
    );

    if (!rawLabel || (nextPreset?.photo && nextPreset?.intro)) {
      setPhotoLoading(false);
      return undefined;
    }

    let active = true;
    (async () => {
      try {
        const [resolvedImg, wikiRes] = await Promise.all([
          nextPreset?.photo ? Promise.resolve('') : getDestinationImage(rawLabel),
          nextPreset?.intro
            ? Promise.resolve(null)
            : fetch(
                `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
                  city.replaceAll(' ', '_'),
                )}`,
                { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5500) },
              )
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null),
        ]);

        if (!active) return;
        if (resolvedImg && !nextPreset?.photo) {
          setPhoto(resolvedImg);
        }
        const wikiSummary = summarizeExtract(wikiRes?.extract);
        if (wikiSummary && !nextPreset?.intro) {
          setIntro(wikiSummary);
        }
      } finally {
        if (active) setPhotoLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [rawLabel, destinationLabel, city]);

  // Subtle GPU-composited scroll parallax on the editorial photograph
  useEffect(() => {
    if (!motionEnabled) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const host = sectionRef.current;
        const media = mediaRef.current;
        if (!host || !media) return;
        const rect = host.getBoundingClientRect();
        const offset = Math.max(-24, Math.min(24, rect.top * -0.06));
        media.style.setProperty('--ts-hero-scroll-y', `${offset.toFixed(1)}px`);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [motionEnabled]);

  const handlePointerMove = (e) => {
    if (!motionEnabled || !sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 14, y: ny * 10 });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  return (
    <section
      ref={sectionRef}
      className="ts-dest-editorial-hero"
      aria-label={`${city} destination overview hero`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Full-bleed atmospheric photograph with parallax + emerald editorial blend */}
      <div
        ref={mediaRef}
        className="ts-dest-editorial-media"
        style={{
          transform: motionEnabled
            ? `translate3d(${(tilt.x * -0.5).toFixed(1)}px, calc(var(--ts-hero-scroll-y, 0px) + ${(
                tilt.y * -0.5
              ).toFixed(1)}px), 0) scale(1.06)`
            : 'none',
        }}
      >
        <SkeletonImage
          src={photo}
          fallbackSrc={fallbackVisual.src}
          resolving={photoLoading}
          variant="hero"
          srcSet={photo.includes('unsplash.com') ? `${photo.replace('w=1080', 'w=640')} 640w, ${photo} 1080w` : undefined}
          sizes="(max-width: 680px) 92vw, 1080px"
          width={1080}
          height={460}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          alt={`${city} landscape`}
          fallbackAlt={`Illustrative editorial artwork for ${city}`}
          onError={() => setPhoto('')}
        />
      </div>

      {/* Multi-stop emerald gradient scrim integrating photo organically */}
      <div className="ts-dest-editorial-scrim" aria-hidden="true" />

      {/* Editorial typography anchored bottom-left */}
      <div className="ts-dest-editorial-content">
        <h1>{city}</h1>
        <p className="ts-dest-editorial-region">
          <MapPin size={15} aria-hidden="true" />
          <span>{regionLine}</span>
        </p>
        {intro && <p className="ts-dest-editorial-intro">{intro}</p>}
      </div>
    </section>
  );
}
