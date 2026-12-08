/* eslint-disable react/prop-types */
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './MotionPrimitives.css';

gsap.registerPlugin(ScrollTrigger);

const REVEAL_EASE = [0.22, 1, 0.36, 1];

/**
 * Smoothly fades and slides content into view when entering the viewport.
 */
export function ScrollReveal({
  children,
  className = '',
  delay = 0,
  y = 24,
  duration = 0.55,
  as = 'div',
}) {
  const reduced = useReducedMotion();
  const Component = motion[as] || motion.div;

  if (reduced) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <Component
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration, delay, ease: REVEAL_EASE }}
    >
      {children}
    </Component>
  );
}

/**
 * Container for staggered child reveal animations.
 */
export function StaggerGroup({ children, className = '', stagger = 0.08 }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: stagger } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: REVEAL_EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Seamless infinite horizontal marquee strip.
 */
export function InfiniteMarquee({
  items = [],
  reverse = false,
  speed = 32,
  variant = 'solid',
  className = '',
}) {
  const reduced = useReducedMotion();

  return (
    <div
      className={`ts-marquee ts-marquee-${variant} ${reverse ? 'is-reverse' : ''} ${reduced ? 'is-reduced' : ''} ${className}`}
      style={{ '--ts-marquee-duration': `${speed}s` }}
      aria-hidden="true"
    >
      <div className="ts-marquee-track">
        {[0, 1].map((dup) => (
          <div className="ts-marquee-group" key={dup}>
            {items.map((item, idx) => (
              <span className="ts-marquee-item" key={`${dup}-${idx}`}>
                <span>{item}</span>
                <i className="ts-marquee-dot" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Subtle GSAP ScrollTrigger-driven horizontal & vertical parallax text.
 */
export function ParallaxText({
  children,
  xOffset = 60,
  yOffset = -18,
  className = '',
  as = 'div',
}) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { x: -xOffset, y: -yOffset },
        {
          x: xOffset,
          y: yOffset,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.75,
          },
        }
      );
    }, ref);

    return () => ctx.revert();
  }, [xOffset, yOffset, reduced]);

  const Tag = as;
  return (
    <Tag ref={ref} className={`ts-parallax-text ${className}`}>
      {children}
    </Tag>
  );
}
