import React, { useCallback, useRef, useState } from 'react';
import { motion } from 'motion/react';

const Magnet = ({
  children,
  padding = 50,
  disabled = false,
  magnetStrength = 2,
  className = '',
  style,
  ...rest
}) => {
  const ref = useRef(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isNear, setIsNear] = useState(false);

  const handleMouseMove = useCallback(
    (e) => {
      if (disabled || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const range = Math.max(rect.width, rect.height) / 2 + padding;
      if (dist < range) {
        const strength = (1 - dist / range) * magnetStrength;
        setPosition({ x: dx * strength, y: dy * strength });
        setIsNear(true);
      } else {
        setPosition({ x: 0, y: 0 });
        setIsNear(false);
      }
    },
    [disabled, padding, magnetStrength]
  );

  const handleMouseLeave = useCallback(() => {
    setPosition({ x: 0, y: 0 });
    setIsNear(false);
  }, []);

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ x: position.x, y: position.y }}
      transition={{ type: 'spring', stiffness: 300, damping: 20, mass: 0.5 }}
      className={className}
      style={{ display: 'inline-block', cursor: isNear ? 'pointer' : 'default', ...style }}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

export default Magnet;
