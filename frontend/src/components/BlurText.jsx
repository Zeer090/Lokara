import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';

const BlurText = ({
  text = '',
  delay = 200,
  className = '',
  animateBy = 'words',
  direction = 'top',
  threshold = 0.1,
  rootMargin = '0px',
  animationFrom,
  animationTo,
  easing = [0.2, 0.65, 0.3, 0.9],
  onAnimationComplete,
  stepDuration = 0.35,
  once = true,
}) => {
  const elements = animateBy === 'words' ? text.split(' ') : text.split('');
  const MotionComponent = motion.span;

  const defaultFrom = animationFrom || {
    filter: 'blur(10px)',
    opacity: 0,
    y: direction === 'top' ? -20 : direction === 'bottom' ? 20 : 0,
    x: direction === 'left' ? -20 : direction === 'right' ? 20 : 0,
  };
  const defaultTo = animationTo || [
    {
      filter: 'blur(5px)',
      opacity: 0.5,
      y: direction === 'top' ? -5 : direction === 'bottom' ? 5 : 0,
      x: direction === 'left' ? -5 : direction === 'right' ? 5 : 0,
    },
    { filter: 'blur(0px)', opacity: 1, y: 0, x: 0 },
  ];

  const ref = useRef(null);
  const inView = useInView(ref, { once, margin: rootMargin, amount: threshold });
  const [triggered, setTriggered] = useState(false);

  useEffect(() => {
    if (once) {
      if (inView && !triggered) setTriggered(true);
    } else {
      setTriggered(inView);
    }
  }, [inView, triggered, once]);

  return (
    <span ref={ref} className={`inline ${className}`} aria-label={text}>
      {elements.map((el, i) => (
        <MotionComponent
          key={i}
          initial={defaultFrom}
          animate={triggered ? defaultTo[defaultTo.length - 1] : defaultFrom}
          transition={{
            duration: stepDuration,
            delay: (i * delay) / 1000,
            ease: easing,
          }}
          style={{ display: 'inline-block', willChange: 'transform, opacity, filter' }}
          aria-hidden
          onAnimationComplete={i === elements.length - 1 && triggered ? onAnimationComplete : undefined}
        >
          {el === ' ' ? '\u00A0' : el}
          {animateBy === 'words' && i < elements.length - 1 ? '\u00A0' : ''}
        </MotionComponent>
      ))}
    </span>
  );
};

export default BlurText;
