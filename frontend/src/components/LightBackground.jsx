import React from 'react';

/**
 * Clean white architectural background with subtle blueprint grid,
 * micro-dot intersections, and soft ambient blue/indigo light accents.
 * Lightweight (pure CSS, zero WebGL overhead) so content stays crisp and fast.
 */
export default function LightBackground({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden bg-[#fbfcfe] ${className}`}
    >
      {/* Top-right soft sky-blue ambient glow */}
      <div
        className="absolute -top-32 -right-24 h-[520px] w-[520px] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(96, 165, 250, 0.24) 0%, rgba(147, 197, 253, 0.08) 55%, transparent 75%)',
        }}
      />

      {/* Mid-left soft indigo/violet ambient glow */}
      <div
        className="absolute top-1/3 -left-36 h-[480px] w-[480px] rounded-full opacity-45 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(129, 140, 248, 0.20) 0%, rgba(199, 210, 254, 0.07) 55%, transparent 75%)',
        }}
      />

      {/* Bottom-right subtle cyan/blue glow */}
      <div
        className="absolute -bottom-32 right-1/4 h-[420px] w-[420px] rounded-full opacity-40 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, rgba(186, 230, 253, 0.05) 60%, transparent 78%)',
        }}
      />

      {/* Subtle architectural hairline grid */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(37, 99, 235, 0.045) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(37, 99, 235, 0.045) 1px, transparent 1px)
          `,
          backgroundSize: '44px 44px',
          maskImage:
            'radial-gradient(ellipse 85% 75% at 50% 30%, #000 55%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 75% at 50% 30%, #000 55%, transparent 100%)',
        }}
      />

      {/* Crisp micro-dots at grid intersections */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(rgba(30, 64, 175, 0.14) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          backgroundPosition: '-0.5px -0.5px',
          maskImage:
            'radial-gradient(ellipse 75% 65% at 50% 25%, #000 40%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 65% at 50% 25%, #000 40%, transparent 100%)',
        }}
      />
    </div>
  );
}
