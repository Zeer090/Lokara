import React, { useEffect, useRef, useState } from 'react';
import { useInView, useMotionValue, useSpring } from 'motion/react';

const CountUp = ({
  from = 0,
  to = 100,
  direction = 'up',
  delay = 0,
  duration = 1,
  separator = '',
  decimal = '.',
  decimals = 0,
  className = '',
  onStart,
  onEnd,
  once = true,
}) => {
  const motionVal = useMotionValue(direction === 'down' ? to : from);
  const springVal = useSpring(motionVal, { duration: duration * 1000, bounce: 0 });
  const ref = useRef(null);
  const inView = useInView(ref, { once, margin: '0px' });
  const [displayVal, setDisplayVal] = useState(direction === 'down' ? to : from);

  useEffect(() => {
    if (!inView) {
      if (!once) {
        const resetVal = direction === 'down' ? to : from;
        motionVal.jump(resetVal);
        setDisplayVal(formatNumber(resetVal, decimals, decimal, separator));
      }
      return;
    }
    const timer = setTimeout(() => {
      onStart?.();
      motionVal.set(direction === 'down' ? from : to);
    }, delay * 1000);
    return () => clearTimeout(timer);
  }, [inView, once, delay, direction, from, to, decimals, decimal, separator, motionVal, onStart]);

  useEffect(() => {
    const unsubscribe = springVal.on('change', (latest) => {
      const formatted = formatNumber(latest, decimals, decimal, separator);
      setDisplayVal(formatted);
      if (
        (direction === 'down' && latest <= from) ||
        (direction === 'up' && latest >= to)
      ) onEnd?.();
    });
    return unsubscribe;
  }, [springVal, decimals, decimal, separator, direction, from, to, onEnd]);

  function formatNumber(num, decimals, decimal, separator) {
    const fixed = num.toFixed(decimals);
    const [int, dec] = fixed.split('.');
    const intFormatted = separator
      ? int.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
      : int;
    return dec !== undefined ? intFormatted + decimal + dec : intFormatted;
  }

  return (
    <span ref={ref} className={className}>
      {displayVal}
    </span>
  );
};

export default CountUp;
