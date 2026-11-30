import React, { useRef } from 'react';
import { motion, useInView } from 'motion/react';

const AnimatedContent = ({
  children,
  distance = 50,
  direction = 'vertical',
  delay = 0,
  duration = 0.6,
  initialOpacity = 0,
  animateOpacity = true,
  scale = 1,
  threshold = 0.15,
  rootMargin = '0px',
  className = '',
  style,
  once = true,
}) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once, margin: rootMargin, amount: threshold });

  const initial = {
    opacity: animateOpacity ? initialOpacity : 1,
    scale: scale !== 1 ? scale : undefined,
    y: direction === 'vertical' ? distance : 0,
    x: direction === 'horizontal' ? distance : 0,
  };

  const animate = inView
    ? { opacity: 1, scale: 1, y: 0, x: 0 }
    : initial;

  return (
    <motion.div
      ref={ref}
      initial={initial}
      animate={animate}
      transition={{
        duration,
        delay,
        ease: [0.25, 0.1, 0.25, 1],
      }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
};

export default AnimatedContent;
