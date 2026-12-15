import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';

export default function CustomCursor() {
  const { motionEnabled } = useTheme();
  const ringRef = useRef(null);
  const dotRef = useRef(null);
  const posRef = useRef({ mx: -100, my: -100, rx: -100, ry: -100, initialized: false });
  const [enabled, setEnabled] = useState(false);
  const [label, setLabel] = useState('');
  const [pressed, setPressed] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const fine = window.matchMedia('(pointer: fine) and (min-width: 1024px)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      const active = fine.matches && !reduced.matches && motionEnabled;
      setEnabled(active);
      document.documentElement.classList.toggle('ts-custom-cursor-active', active);
      if (!active) {
        setVisible(false);
        setLabel('');
        setPressed(false);
      }
    };
    update();
    fine.addEventListener?.('change', update);
    reduced.addEventListener?.('change', update);
    return () => {
      document.documentElement.classList.remove('ts-custom-cursor-active');
      fine.removeEventListener?.('change', update);
      reduced.removeEventListener?.('change', update);
    };
  }, [motionEnabled]);

  useEffect(() => {
    if (!enabled) return undefined;

    let rafId = 0;

    const onMove = (e) => {
      const p = posRef.current;
      p.mx = e.clientX;
      p.my = e.clientY;
      if (!p.initialized) {
        p.rx = p.mx;
        p.ry = p.my;
        p.initialized = true;
      }
      setVisible(true);

      const customEl = e.target?.closest?.('[data-cursor]');
      const custom = customEl?.getAttribute('data-cursor') || '';
      const nextLabel = custom || (e.target?.closest?.('button, a, [role="button"]') ? '•' : '');
      setLabel((prev) => (prev === nextLabel ? prev : nextLabel));
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onHide = () => {
      setVisible(false);
      setPressed(false);
      setLabel('');
      posRef.current.initialized = false;
    };

    const loop = () => {
      const p = posRef.current;
      p.rx += (p.mx - p.rx) * 0.34;
      p.ry += (p.my - p.ry) * 0.34;
      const scaleVal = pressed ? 0.88 : 1;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${p.mx}px, ${p.my}px, 0) translate(-50%, -50%) scale(${scaleVal})`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${p.rx}px, ${p.ry}px, 0) translate(-50%, -50%) scale(${scaleVal})`;
      }
      rafId = window.requestAnimationFrame(loop);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    window.addEventListener('blur', onHide);
    document.addEventListener('mouseleave', onHide);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onHide);
      document.removeEventListener('mouseleave', onHide);
    };
  }, [enabled, pressed]);

  if (!enabled || !visible) return null;

  const hasText = label && label !== '•';
  const active = Boolean(label);

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        className={`ts-cursor-ring${active ? ' active' : ''}${hasText ? ' labeled' : ''}${pressed ? ' pressed' : ''}`}
      >
        {hasText ? <span>{label}</span> : null}
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        className={`ts-cursor-dot${pressed ? ' pressed' : ''}`}
      />
    </>
  );
}
