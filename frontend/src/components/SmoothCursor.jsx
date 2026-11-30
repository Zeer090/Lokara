import React, { useEffect, useRef } from 'react';

/**
 * Smooth spring-trailing cursor halo + inner accent dot.
 * Uses direct DOM transforms inside requestAnimationFrame for 60-120fps
 * with zero React re-renders. Automatically disabled on touch devices
 * and when prefers-reduced-motion is enabled.
 */
export default function SmoothCursor() {
  const ringRef = useRef(null);
  const dotRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isFinePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || reduceMotion) return;

    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!ring || !dot) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let dotX = -100;
    let dotY = -100;
    let visible = false;
    let hovering = false;
    let pressing = false;
    let rafId = 0;

    const interactiveSelector =
      'a, button, [role="button"], input, select, textarea, label, .gooey-nav__link';

    const setOpacity = (val) => {
      ring.style.opacity = val;
      dot.style.opacity = val;
    };

    const onMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        ringX = mouseX;
        ringY = mouseY;
        dotX = mouseX;
        dotY = mouseY;
        visible = true;
        setOpacity('1');
      }
      const target = e.target;
      hovering = Boolean(target && target.closest && target.closest(interactiveSelector));
    };

    const onDown = () => {
      pressing = true;
    };

    const onUp = () => {
      pressing = false;
    };

    const onLeave = () => {
      visible = false;
      setOpacity('0');
    };

    const tick = () => {
      // Smooth spring-like lerp
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      dotX += (mouseX - dotX) * 0.42;
      dotY += (mouseY - dotY) * 0.42;

      const ringScale = pressing ? 0.78 : hovering ? 1.55 : 1;
      const dotScale = pressing ? 1.4 : hovering ? 0.5 : 1;

      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${ringScale})`;
      ring.style.borderColor = hovering
        ? 'rgba(37, 99, 235, 0.75)'
        : 'rgba(37, 99, 235, 0.42)';
      ring.style.backgroundColor = hovering
        ? 'rgba(59, 130, 246, 0.10)'
        : 'rgba(59, 130, 246, 0.03)';

      dot.style.transform = `translate3d(${dotX}px, ${dotY}px, 0) translate(-50%, -50%) scale(${dotScale})`;

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9999]">
      {/* Trailing magnetic ring */}
      <div
        ref={ringRef}
        style={{
          opacity: 0,
          transition:
            'opacity 0.2s ease, border-color 0.2s ease, background-color 0.2s ease',
          willChange: 'transform',
        }}
        className="fixed top-0 left-0 h-8 w-8 rounded-full border-[1.5px] backdrop-blur-[1px]"
      />
      {/* Crisp inner accent dot */}
      <div
        ref={dotRef}
        style={{
          opacity: 0,
          transition: 'opacity 0.2s ease',
          willChange: 'transform',
        }}
        className="fixed top-0 left-0 h-2 w-2 rounded-full bg-blue-600 shadow-[0_0_10px_rgba(37,99,235,0.65)]"
      />
    </div>
  );
}
