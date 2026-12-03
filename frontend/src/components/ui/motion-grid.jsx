import React from 'react';

export function MotionGrid({
  speed = '18s',
  opacity = 0.14,
  direction = 'right',
  lineColor = '20, 184, 166',
  lineWidth = '1px',
  gridSpacing = '20px',
  backgroundColor = '#eef2f6',
  glowGradient = 'radial-gradient(115% 52% at 50% 0%, rgba(20, 184, 166, 0.22) 0%, transparent 72%), radial-gradient(115% 52% at 50% 100%, rgba(20, 184, 166, 0.22) 0%, transparent 72%)',
  enableGlow = true,
  className = '',
  children,
}) {
  const rawId = React.useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const shift = direction === 'right' ? '40px' : '-40px';

  return (
    <div
      className={['relative overflow-hidden', className].filter(Boolean).join(' ')}
      style={{ backgroundColor }}
    >
      <style>{`
        @keyframes diagonalGridTranslate_${id} {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(${shift}, ${shift}, 0);
          }
        }
      `}</style>

      {enableGlow && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 pointer-events-none"
          style={{
            background: glowGradient,
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
          }}
        />
      )}

      {/* GPU-composited transform layer (60-120fps, zero background-position repaint) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none overflow-hidden"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: '-40px',
            '--speed': speed,
            '--line-color': lineColor,
            '--opacity': opacity,
            '--line-width': lineWidth,
            '--grid-spacing': gridSpacing,
            backgroundImage: `
              repeating-linear-gradient(45deg, rgba(var(--line-color), var(--opacity)) 0, rgba(var(--line-color), var(--opacity)) var(--line-width), transparent var(--line-width), transparent var(--grid-spacing)),
              repeating-linear-gradient(-45deg, rgba(var(--line-color), var(--opacity)) 0, rgba(var(--line-color), var(--opacity)) var(--line-width), transparent var(--line-width), transparent var(--grid-spacing))
            `,
            backgroundSize: '40px 40px',
            willChange: 'transform',
            animation: `diagonalGridTranslate_${id} var(--speed) linear infinite`,
          }}
        />
      </div>

      {children && <div className="relative z-20">{children}</div>}
    </div>
  );
}

export default MotionGrid;
