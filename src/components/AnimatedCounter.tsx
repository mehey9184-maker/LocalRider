import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface AnimatedCounterProps {
  value: number;
  duration?: number; // Retained for existing callers; never interpolate financial values.
  isCurrency?: boolean;
}

export const AnimatedCounter = React.memo(({ value, isCurrency = false }: AnimatedCounterProps) => {
  const reduceMotion = useReducedMotion();
  // Show the actual value immediately. Animate presentation, not account balances.
  const label = Number.isFinite(value) ? (isCurrency ? `R ${value.toFixed(2)}` : String(Math.round(value))) : '—';
  return (
    <motion.span
      initial={reduceMotion ? false : { opacity: 0.75 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.24 }}
      className="inline-block tabular-nums"
    >
      {label}
    </motion.span>
  );
});

AnimatedCounter.displayName = 'AnimatedCounter';
