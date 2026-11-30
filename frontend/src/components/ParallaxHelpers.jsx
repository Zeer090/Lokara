import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

/**
 * GPU-accelerated vertical scroll parallax wrapper.
 * Moves content smoothly from +offset to -offset as it crosses the viewport.
 */
export function ParallaxLayer({ children, offset = 36, className = '' }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y, willChange: 'transform' }}>
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Multi-layered atmospheric wave + gradient mist bridge that seamlessly
 * unifies two adjacent landing-page section backgrounds.
 */
export function SectionBridge({
  fromColor = '#fbfcfe',
  toColor = '#eff6ff',
  midColor = 'rgba(147, 197, 253, 0.25)',
  flip = false,
  className = '',
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative w-full h-24 sm:h-32 overflow-hidden select-none ${className}`}
      style={{ backgroundColor: fromColor }}
    >
      {/* Soft atmospheric mist gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, ${fromColor} 0%, ${midColor} 50%, ${toColor} 100%)`,
        }}
      />

      {/* Back translucent wave */}
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className={`absolute inset-x-0 bottom-0 w-full h-full ${flip ? 'scale-x-[-1]' : ''}`}
      >
        <path
          d="M0,48 C240,104 480,8 720,56 C960,104 1200,24 1440,64 L1440,120 L0,120 Z"
          fill={toColor}
          fillOpacity="0.45"
        />
        <path
          d="M0,74 C300,22 600,112 900,66 C1140,30 1320,76 1440,54 L1440,120 L0,120 Z"
          fill={toColor}
        />
      </svg>
    </div>
  );
}
