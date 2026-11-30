import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';

/**
 * PageWrapper — wraps every page with a smooth popup entrance animation.
 * Children fade + scale in from slightly below when the page mounts.
 * Usage: wrap the top-level return of each page with <PageWrapper>...</PageWrapper>
 */
const PageWrapper = ({
  children,
  className = '',
  delay = 0,
  duration = 0.45,
}) => {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.98 }}
      transition={{
        duration,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
};

export default PageWrapper;
