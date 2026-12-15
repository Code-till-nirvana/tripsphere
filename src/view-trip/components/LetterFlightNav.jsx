/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import './LetterFlightNav.css';

const CFG = {
  railW: 56,
  edgePad: 16,
  headingPx: 26,
  ridingPx: 16,
  queuePx: 13,
  topPad: 84,
  currentGap: 18,
  queueSlot: 18,
  queuePad: 22,
  textPad: 6,
  thresholdPct: 12,
  flipZone: 140,
  detachZone: 150,
  stagger: 0.16,
  arc: 28,
  queueAlpha: 0.55,
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function measureLabels(labels, fontFamily) {
  const box = document.createElement('div');
  box.style.cssText = `position:fixed;left:-9999px;top:0;visibility:hidden;white-space:pre;font-size:100px;line-height:1;font-weight:700;letter-spacing:0.02em;font-family:${fontFamily};`;
  document.body.appendChild(box);
  const metrics = {};
  for (const label of labels) {
    box.textContent = '';
    const spans = label.split('').map((ch) => {
      const sp = document.createElement('span');
      sp.textContent = ch;
      box.appendChild(sp);
      return sp;
    });
    const adv = spans.map((sp) => sp.getBoundingClientRect().width / 100);
    const cum = [];
    let total = 0;
    for (const a of adv) {
      cum.push(total);
      total += a;
    }
    metrics[label] = { adv, cum, total };
  }
  box.remove();
  return metrics;
}

export default function LetterFlightNav({ sections = [] }) {
  const overlayRef = useRef(null);
  const railRef = useRef(null);
  const needleRef = useRef(null);
  const hitRefs = useRef([]);
  const letterRefs = useRef([]);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeId, setActiveId] = useState(sections[0]?.id || '');

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (!sections.length) return undefined;

    if (reducedMotion) {
      const onScroll = () => {
        const threshold = window.innerHeight * 0.25;
        let current = sections[0].id;
        for (const sec of sections) {
          const el = document.getElementById(sec.id);
          if (el && el.getBoundingClientRect().top <= threshold) current = sec.id;
        }
        setActiveId(current);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => window.removeEventListener('scroll', onScroll);
    }

    const desktopMq = window.matchMedia('(min-width: 1024px) and (pointer: fine)');
    const fontFamily = getComputedStyle(document.body).fontFamily || 'inherit';
    const metrics = measureLabels(sections.map((s) => s.label), fontFamily);

    const getAnchors = () => {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      return sections.map((sec) => {
        const el = document.getElementById(sec.id);
        if (!el) return { anchor: 0, bottom: 0 };
        const rect = el.getBoundingClientRect();
        return {
          anchor: rect.top + scrollY,
          bottom: rect.bottom + scrollY,
        };
      });
    };

    let anchors = getAnchors();
    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => { anchors = getAnchors(); })
      : null;
    ro?.observe(document.body);
    const onResize = () => { anchors = getAnchors(); };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const render = () => {
      if (!desktopMq.matches || !overlayRef.current) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const vh = window.innerHeight;
      const vw = overlayRef.current.clientWidth || window.innerWidth;
      const docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      const C = window.scrollY || window.pageYOffset || 0;
      const M = Math.max(1, docH - vh);
      const R = clamp01(C / M);

      const base = CFG.edgePad;
      const span = Math.max(1, vh - 2 * CFG.edgePad);
      const drift = base - R * (2 * CFG.edgePad);

      if (needleRef.current) {
        needleRef.current.style.top = `${base + R * span}px`;
        needleRef.current.style.opacity = String(clamp01(R / 0.02));
      }

      const L = Math.max(CFG.topPad + 20, (CFG.thresholdPct / 100) * vh);
      const A = CFG.topPad;
      const I = vh - CFG.queuePad;
      const D = CFG.headingPx;
      const rideScale = CFG.ridingPx / D;
      const queueScale = CFG.queuePx / D;
      const railCenterX = vw - CFG.railW / 2;

      const states = sections.map((sec, idx) => {
        const m = metrics[sec.label];
        const rideLen = m.total * D * rideScale;
        const v = anchors[idx].anchor - C + drift;
        const secL = Math.max(L, A + idx * CFG.queueSlot + CFG.currentGap + 18);
        let flipP = clamp01((secL + CFG.flipZone - v) / CFG.flipZone);
        if (anchors[idx].anchor - M > secL) {
          const t = Math.min(anchors[idx].bottom - vh, M - 24);
          const n = Math.max(24, M - t);
          flipP = Math.max(flipP, clamp01((C - t) / n));
        }
        return { v, secL, rideLen, flipP, detachP: 0, yq: I };
      });

      let qIdx = 0;
      for (let idx = sections.length - 1; idx >= 0; idx -= 1) {
        const st = states[idx];
        st.yq = I - CFG.queueSlot * qIdx;
        st.detachP = clamp01((st.yq + CFG.detachZone - (st.v + st.rideLen)) / CFG.detachZone);
        st.railTop = st.v;
        st.rideTop = st.yq - st.rideLen;
        qIdx += 1 - st.detachP;
      }

      // Prevent adjacent vertical labels on the right rail (e.g. EXPLORE & TRACKING) from overlapping
      let nextRailTop = Infinity;
      for (let idx = sections.length - 1; idx >= 0; idx -= 1) {
        const st = states[idx];
        if (st.flipP >= 1) continue;
        const gap = 14;
        if (st.detachP < 1) {
          const safeRideTop = Math.min(st.rideTop, nextRailTop - st.rideLen - gap);
          st.rideTop = safeRideTop;
          nextRailTop = safeRideTop;
        } else {
          const safeV = Math.min(st.v, nextRailTop - st.rideLen - gap);
          st.railTop = safeV;
          nextRailTop = st.railTop;
        }
      }

      let Y = 0;
      let U = 0;
      for (const st of states) {
        if (st.flipP >= 1) Y += 1;
        else if (st.flipP > 0) U += st.flipP;
      }

      const horizPos = (m, charIdx, y, scale, alpha) => {
        const centerOffset = (m.cum[charIdx] + m.adv[charIdx] / 2) * D * scale;
        const fromRight = CFG.railW + CFG.textPad + (m.total * D * scale - centerOffset);
        return { x: vw - fromRight, y, rot: 0, scale, alpha };
      };

      const vertPos = (m, charIdx, topY) => ({
        x: railCenterX,
        y: topY + (m.total - m.cum[charIdx] - m.adv[charIdx] / 2) * D * rideScale,
        rot: -90,
        scale: rideScale,
        alpha: CFG.queueAlpha,
      });

      for (let idx = 0; idx < sections.length; idx += 1) {
        const sec = sections[idx];
        const m = metrics[sec.label];
        const { railTop, rideTop, flipP, detachP, yq } = states[idx];
        const N = m.adv.length;

        let t = 1;
        let reverseOrder = false;
        let fromFn;
        let toFn;
        let isActiveHeading = false;

        if (flipP > 0) {
          t = flipP;
          reverseOrder = true;
          fromFn = (ci) => vertPos(m, ci, railTop);
          if (flipP >= 1) {
            const frac = idx === Y - 1 ? U : 1;
            const y = A + idx * CFG.queueSlot + CFG.currentGap * (1 - frac);
            const sc = 1 - (1 - queueScale) * frac;
            const al = 1 - (1 - CFG.queueAlpha) * frac;
            isActiveHeading = frac < 0.5;
            toFn = (ci) => horizPos(m, ci, y, sc, al);
          } else {
            isActiveHeading = true;
            toFn = (ci) => horizPos(m, ci, A + idx * CFG.queueSlot + CFG.currentGap, 1, 1);
          }
        } else if (detachP < 1) {
          t = detachP;
          reverseOrder = true;
          toFn = (ci) => vertPos(m, ci, rideTop);
          fromFn = (ci) => horizPos(m, ci, yq, queueScale, CFG.queueAlpha);
        } else {
          fromFn = (ci) => vertPos(m, ci, railTop);
          toFn = fromFn;
        }

        const O = 1 + (N - 1) * CFG.stagger;
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        const spans = letterRefs.current[idx] || [];

        for (let ci = 0; ci < N; ci += 1) {
          const sp = spans[ci];
          if (!sp) continue;
          const order = reverseOrder ? N - 1 - ci : ci;
          const localT = clamp01(t * O - order * CFG.stagger);
          const d = easeInOutCubic(localT);

          const p0 = fromFn(ci);
          const p1 = toFn(ci);
          const cx = (p0.x + p1.x) / 2 - CFG.arc;
          const cy = (p0.y + p1.y) / 2;
          const inv = 1 - d;

          const x = inv * inv * p0.x + 2 * inv * d * cx + d * d * p1.x;
          const y = inv * inv * p0.y + 2 * inv * d * cy + d * d * p1.y;
          const rot = p0.rot + (p1.rot - p0.rot) * d;
          const sc = p0.scale + (p1.scale - p0.scale) * d;
          const al = p0.alpha + (p1.alpha - p0.alpha) * d;

          sp.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          sp.style.opacity = al.toFixed(3);
          sp.style.color = isActiveHeading ? '#0d2b26' : '#2f4b41';

          const hw = (m.adv[ci] * D * sc) / 2;
          const hh = (D * sc) / 2;
          const vert = Math.abs(rot) > 45;
          const rx = vert ? hh : hw;
          const ry = vert ? hw : hh;
          minX = Math.min(minX, x - rx);
          maxX = Math.max(maxX, x + rx);
          minY = Math.min(minY, y - ry);
          maxY = Math.max(maxY, y + ry);
        }

        const hit = hitRefs.current[idx];
        if (hit && Number.isFinite(minX)) {
          hit.style.left = `${minX}px`;
          hit.style.top = `${minY}px`;
          hit.style.width = `${maxX - minX}px`;
          hit.style.height = `${maxY - minY}px`;
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [sections, reducedMotion]);

  if (!sections.length) return null;

  const jumpToSection = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = Math.max(0, el.getBoundingClientRect().top + (window.scrollY || 0) - 76);
    window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handleRailClick = (event) => {
    const rail = railRef.current;
    if (!rail) return;
    const rect = rail.getBoundingClientRect();
    const relY = event.clientY - rect.top;
    const span = Math.max(1, window.innerHeight - 2 * CFG.edgePad);
    const pct = clamp01((relY - CFG.edgePad) / span);
    const maxScroll = Math.max(1, Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight);
    window.scrollTo({ top: pct * maxScroll, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  if (reducedMotion) {
    return (
      <nav className="lfn-static-nav" aria-label="Trip sections">
        {sections.map((sec) => (
          <button
            key={sec.id}
            type="button"
            className={`lfn-static-btn ${activeId === sec.id ? 'active' : ''}`}
            onClick={() => jumpToSection(sec.id)}
          >
            {sec.label}
          </button>
        ))}
      </nav>
    );
  }

  const tickCount = 40;
  return (
    <div ref={overlayRef} className="lfn-overlay" aria-label="Trip section navigation">
      <div
        ref={railRef}
        className="lfn-tick-rail"
        onClick={handleRailClick}
        role="slider"
        aria-label="Scroll progress rail"
        aria-valuemin={0}
        aria-valuemax={100}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') window.scrollBy({ top: 320, behavior: 'smooth' });
          if (e.key === 'ArrowUp') window.scrollBy({ top: -320, behavior: 'smooth' });
        }}
      >
        <div className="lfn-ticks-layer" aria-hidden="true">
          {Array.from({ length: tickCount + 1 }, (_, i) => {
            const pct = (i / tickCount) * 100;
            const isMajor = i % 5 === 0;
            return (
              <span
                key={i}
                className={`lfn-tick ${isMajor ? 'major' : 'minor'}`}
                style={{ top: `calc(${CFG.edgePad}px + (100% - ${CFG.edgePad * 2}px) * ${pct / 100})` }}
              />
            );
          })}
        </div>
        <div ref={needleRef} className="lfn-needle" style={{ top: `${CFG.edgePad}px`, opacity: 0 }} aria-hidden="true" />
      </div>

      <div className="lfn-letters-layer">
        {sections.map((sec, idx) => (
          <div key={sec.id} className="lfn-section-group">
            <button
              ref={(el) => { hitRefs.current[idx] = el; }}
              type="button"
              className="lfn-hit"
              aria-label={`Jump to ${sec.label}`}
              onClick={() => jumpToSection(sec.id)}
            />
            {sec.label.split('').map((ch, ci) => (
              <span
                key={`${sec.id}-${ci}`}
                ref={(el) => {
                  if (!letterRefs.current[idx]) letterRefs.current[idx] = [];
                  letterRefs.current[idx][ci] = el;
                }}
                className="lfn-letter"
                style={{ fontSize: `${CFG.headingPx}px` }}
                aria-hidden="true"
              >
                {ch}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
