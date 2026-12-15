import { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';

const WORDS = ['alignment', 'exactness', 'itinerary', 'waypoints'];

export default function KineticWordWipe() {
  const { motionEnabled } = useTheme();
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState('idle');

  useEffect(() => {
    if (!motionEnabled) {
      setIndex(0);
      setPhase('idle');
      return undefined;
    }

    let revealTimer;
    let resetTimer;
    let interval;
    const startDelay = window.setTimeout(() => {
      interval = window.setInterval(() => {
        window.clearTimeout(revealTimer);
        window.clearTimeout(resetTimer);
        setPhase('cover');
        revealTimer = window.setTimeout(() => {
          setIndex((prev) => (prev + 1) % WORDS.length);
          setPhase('reveal');
        }, 260);
        resetTimer = window.setTimeout(() => {
          setPhase('idle');
        }, 640);
      }, 2800);
    }, 4500);

    return () => {
      window.clearTimeout(startDelay);
      window.clearInterval(interval);
      window.clearTimeout(revealTimer);
      window.clearTimeout(resetTimer);
    };
  }, [motionEnabled]);

  return (
    <span className={`ts-kinetic-word phase-${phase}`}>
      <em className="ts-kinetic-text">{WORDS[index]}</em>
      <span className="ts-kinetic-curtain" aria-hidden="true" />
    </span>
  );
}
