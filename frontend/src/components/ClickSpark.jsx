import React, { useCallback, useRef } from 'react';

/**
 * ClickSpark — React Bits
 * Wraps children and fires tiny spark particles on every click/tap.
 *
 * Props
 * ─────
 * sparkColor   string   '#60a5fa'   Color of each spark
 * sparkSize    number   10          Length of each spark line in px
 * sparkRadius  number   15          How far sparks fly from click point
 * sparkCount   number   8           Number of sparks per click
 * duration     number   400         Animation duration in ms
 * easing       string   'ease-out'  CSS easing for the spark travel
 * extraScale   number   1.0         Multiplier if you need a bigger burst
 */
export default function ClickSpark({
  children,
  sparkColor = '#60a5fa',
  sparkSize = 10,
  sparkRadius = 15,
  sparkCount = 8,
  duration = 400,
  easing = 'ease-out',
  extraScale = 1.0,
}) {
  const containerRef = useRef(null);

  const createSpark = useCallback(
    (e) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const origin = {
        x: (e.clientX ?? (e.touches?.[0]?.clientX ?? 0)) - rect.left,
        y: (e.clientY ?? (e.touches?.[0]?.clientY ?? 0)) - rect.top,
      };

      for (let i = 0; i < sparkCount; i++) {
        const angle = (360 / sparkCount) * i;
        const rad = (angle * Math.PI) / 180;
        const tx = Math.cos(rad) * sparkRadius * extraScale;
        const ty = Math.sin(rad) * sparkRadius * extraScale;

        const spark = document.createElement('span');
        spark.style.cssText = `
          position: absolute;
          pointer-events: none;
          left: ${origin.x}px;
          top: ${origin.y}px;
          width: ${sparkSize}px;
          height: 2px;
          border-radius: 2px;
          background: ${sparkColor};
          transform-origin: 0 50%;
          transform: rotate(${angle}deg) scaleX(0);
          z-index: 9999;
          will-change: transform, opacity;
        `;
        container.appendChild(spark);

        // Animate out
        spark.animate(
          [
            { transform: `rotate(${angle}deg) scaleX(0)`, opacity: 1, translate: '0 0' },
            { transform: `rotate(${angle}deg) scaleX(1)`, opacity: 1, translate: `${tx * 0.4}px ${ty * 0.4}px` },
            { transform: `rotate(${angle}deg) scaleX(0.6)`, opacity: 0, translate: `${tx}px ${ty}px` },
          ],
          { duration, easing, fill: 'forwards' }
        ).onfinish = () => spark.remove();
      }
    },
    [sparkColor, sparkSize, sparkRadius, sparkCount, duration, easing, extraScale]
  );

  return (
    <span
      ref={containerRef}
      onClick={createSpark}
      onTouchStart={createSpark}
      style={{ position: 'relative', display: 'contents' }}
    >
      {children}
    </span>
  );
}
